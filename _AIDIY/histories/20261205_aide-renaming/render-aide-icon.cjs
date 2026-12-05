const {app,BrowserWindow}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../../..');
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('force-device-scale-factor','1');
app.setPath('userData',path.join(__dirname,'icon-render-profile'));
app.whenReady().then(async()=>{
 try {
 const window=new BrowserWindow({width:512,height:512,show:false,frame:false,useContentSize:true,webPreferences:{offscreen:true,contextIsolation:true,nodeIntegration:false}});
 const source=fs.readFileSync(path.join(root,'frontend_aide/aidiy_aide/AiDiy_aide.svg'),'utf8');
 await window.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<style>html,body{margin:0;width:512px;height:512px;overflow:hidden}</style>'+source));
 await window.webContents.executeJavaScript('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode())))');
 await new Promise(resolve=>setTimeout(resolve,600));
 const img=await window.webContents.capturePage({x:0,y:0,width:512,height:512});
 fs.writeFileSync(path.join(__dirname,'aide-icon-render.png'),img.toPNG());
 console.log(JSON.stringify(img.getSize()));
 window.destroy();app.quit();
 }catch(e){console.error(e);app.exit(1)}
});
