const {generateReminders}=require('../services/casinoNotificaciones.service');
let timer; let running=false;
const run=async()=>{if(running)return;running=true;try{await generateReminders();}catch(e){console.error('Avisos Casino:',e.message);}finally{running=false;}};
const start=()=>{if(timer)return;timer=setInterval(run,15000);timer.unref();run();};
module.exports={start};
