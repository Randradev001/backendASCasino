const { getPool, sql } = require('../conectorMysql/conectorSqlServer');
const { isSecurityAdmin, hasPermission } = require('../middleware/securityAuthorization');
const { SecurityError } = require('./seguridad.service');
const titles = { NUEVO: 'Nuevo pedido recibido', PREPARACION: 'Pedido en preparación', ENTREGADO: 'Pedido entregado', RECHAZADO: 'Pedido rechazado', MODIFICADO: 'Pedido modificado', ANULADO: 'Pedido anulado', EVALUACION: 'Pedido evaluado', VENCIDO: 'Pedido sin aceptar: hora de entrega vencida' };
const generateReminders = async () => {
 const pool = await getPool();
 await pool.request().query(`
 SET XACT_ABORT ON;
 BEGIN TRANSACTION;
 INSERT dbo.CasinoNotificacion(GECODEMP,PEDNumero,Tipo,Clave,FechaEntrega)
 SELECT P.GECODEMP,P.PEDNumero,T.Tipo,
 CONCAT(P.PEDNumero,'-',CONVERT(varchar(23),P.PedHHEntrega,121),'-',T.Tipo),P.PedHHEntrega
 FROM SSP06OPPedidosPlanta P CROSS APPLY (
 SELECT CASE WHEN P.PedHHEntrega<GETDATE() THEN 'VENCIDO'
 WHEN DATEDIFF(second,GETDATE(),P.PedHHEntrega)<=600 THEN 'TIEMPO_10'
 WHEN DATEDIFF(second,GETDATE(),P.PedHHEntrega)<=1200 THEN 'TIEMPO_20'
 WHEN DATEDIFF(second,GETDATE(),P.PedHHEntrega)<=1800 THEN 'TIEMPO_30'
 WHEN DATEDIFF(second,GETDATE(),P.PedHHEntrega)<=2700 THEN 'TIEMPO_45'
 ELSE 'TIEMPO_60' END Tipo) T
 WHERE P.PedEstadoIngreso=1 AND P.PedHHEntrega<=DATEADD(minute,60,GETDATE())
 AND NOT EXISTS(SELECT 1 FROM dbo.CasinoNotificacion N WITH(UPDLOCK,HOLDLOCK)
 WHERE N.GECODEMP=P.GECODEMP AND N.Clave=CONCAT(P.PEDNumero,'-',CONVERT(varchar(23),P.PedHHEntrega,121),'-',T.Tipo));
 COMMIT TRANSACTION;`);
};
const scope = (auth) => {
 const admin = isSecurityAdmin(auth);
 const casino = hasPermission(auth.permissions, { sistema:55,modulo:1,programa:10 });
 const own = [ [55,1,1],[55,5,6],[2,1,2],[2,2,3] ].some(([sistema,modulo,programa])=>hasPermission(auth.permissions,{sistema,modulo,programa}));
 if (!admin && !casino && !own) throw new SecurityError(403,'FORBIDDEN','No tiene acceso a notificaciones de Casino.');
 return { admin, casino, own };
};
const request = async (auth) => {
 const access = scope(auth); const pool = await getPool();
 return pool.request().input('emp',sql.Int,auth.company.empCod).input('login',sql.VarChar(10),auth.user.login)
 .input('admin',sql.Bit,access.admin).input('casino',sql.Bit,access.casino).input('own',sql.Bit,access.own);
};
const visible = `N.GECODEMP=@emp AND (
 @admin=1 OR (@own=1 AND N.Tipo IN('PREPARACION','ENTREGADO','RECHAZADO') AND P.PedRutSolicita=U.UsuRut)
 OR (@casino=1 AND N.Tipo NOT IN('PREPARACION','ENTREGADO','RECHAZADO') AND EXISTS(
 SELECT 1 FROM SSP06MACasinoUsuario CU JOIN SSP06MACasinosPlanta C ON C.GECODEMP=CU.GECODEMP AND C.CASICod=CU.CASICod AND C.CASIActivo=1
 JOIN URolesPorUser R ON R.GECODEMP=CU.GECODEMP AND R.UsuLogin=CU.UsuLogin AND RTRIM(R.ROLCod)='CASINO_ADM'
 WHERE CU.GECODEMP=@emp AND CU.CASICod=P.CASICod AND RTRIM(CU.UsuLogin)=@login))
 OR (@casino=1 AND N.Tipo='RECHAZADO' AND EXISTS(SELECT 1 FROM SSP06MACasinoUsuario CU
 JOIN SSP06MACasinosPlanta C ON C.GECODEMP=CU.GECODEMP AND C.CASICod=CU.CASICod AND C.CASIActivo=1
 JOIN URolesPorUser R ON R.GECODEMP=CU.GECODEMP AND R.UsuLogin=CU.UsuLogin AND RTRIM(R.ROLCod)='CASINO_ADM'
 WHERE CU.GECODEMP=@emp AND CU.CASICod=P.CASICod AND RTRIM(CU.UsuLogin)=@login)))
 AND (N.Tipo NOT LIKE 'TIEMPO_%' AND N.Tipo<>'VENCIDO' OR (P.PedEstadoIngreso=1 AND N.FechaEntrega=P.PedHHEntrega))`;
const joins = `FROM CasinoNotificacion N JOIN SSP06OPPedidosPlanta P ON P.GECODEMP=N.GECODEMP AND P.PEDNumero=N.PEDNumero
 JOIN USUARIOS U ON U.GECODEMP=@emp AND RTRIM(U.UsuLogin)=@login
 LEFT JOIN CasinoNotificacionLectura L ON L.GECODEMP=@emp AND L.UsuLogin=@login AND L.Id=N.Id`;
const list = async auth => {
 const r=await (await request(auth)).query(`SELECT TOP(100) N.Id,N.PEDNumero,N.Tipo,N.CreadoEn,L.LeidoEn ${joins} WHERE ${visible} ORDER BY N.Id DESC;
 SELECT COUNT(*) unread ${joins} WHERE ${visible} AND L.Id IS NULL;`);
 return { unread:r.recordsets[1][0].unread, items:r.recordsets[0].map(n=>({id:String(n.Id),number:Number(n.PEDNumero),type:n.Tipo,title:titles[n.Tipo] || 'Pedido sin aceptar: entrega en '+n.Tipo.replace('TIEMPO_','')+' minutos',createdAt:n.CreadoEn,read:Boolean(n.LeidoEn)})) };
};
const markRead = async (auth,id) => {
 if(id!==null && !/^\d+$/.test(String(id))) throw new SecurityError(400,'VALIDATION_ERROR','Notificación inválida.');
 await (await request(auth)).input('id',sql.BigInt,id).query(`
 SET XACT_ABORT ON; BEGIN TRANSACTION;
 INSERT CasinoNotificacionLectura(GECODEMP,UsuLogin,Id)
 SELECT @emp,@login,N.Id ${joins} WHERE ${visible} AND L.Id IS NULL AND (@id IS NULL OR N.Id=@id)
 AND NOT EXISTS(SELECT 1 FROM CasinoNotificacionLectura X WITH(UPDLOCK,HOLDLOCK) WHERE X.GECODEMP=@emp AND X.UsuLogin=@login AND X.Id=N.Id);
 COMMIT TRANSACTION;`);
};
module.exports={list,markRead,generateReminders,scope};
