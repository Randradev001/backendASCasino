const service=require('../services/casinoNotificaciones.service');
const {SecurityError}=require('../services/seguridad.service');
const handle=fn=>async(req,res)=>{try { return res.json(await fn(req)); } catch(e){ if(e instanceof SecurityError) return res.status(e.status).json({code:e.code,message:e.message}); console.error('Notificaciones Casino:',e.message); return res.status(500).json({message:'No fue posible consultar las notificaciones.'}); }};
module.exports={list:handle(req=>service.list(req.auth)),read:handle(async req=>{await service.markRead(req.auth,req.params.id==='todas'?null:req.params.id);return {ok:true};})};
