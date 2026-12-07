const test=require('node:test');
const assert=require('node:assert/strict');
const {scope}=require('../src/services/casinoNotificaciones.service');
test('administrador recibe alcance completo sin asignar programas al usuario',()=>{
 assert.equal(scope({user:{roles:['ADMINFULL']},permissions:{}}).admin,true);
});
test('perfil Casino requiere permiso operacional; solicitante usa sus programas',()=>{
 const auth={user:{roles:[]},permissions:{programas:[{SistCod:55,Modcod:1,ProgCod:10}]}};
 assert.deepEqual(scope(auth),{admin:false,casino:true,own:false});
 auth.permissions.programas=[{SistCod:2,Modcod:1,ProgCod:2}];
 assert.deepEqual(scope(auth),{admin:false,casino:false,own:true});
});
test('ADMFULL no equivale a ADMINFULL ni concede notificaciones por sí solo',()=>{
 assert.throws(()=>scope({user:{roles:['ADMFULL']},permissions:{}}),{status:403});
});
