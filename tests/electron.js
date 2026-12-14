// Champ synthétique dans un environnement de test isolé.
const {app,BrowserWindow}=require('electron');
let win;
app.whenReady().then(()=>{
    win=new BrowserWindow({title:'GhostType-Test',width:900,height:300});
    win.webContents.on('console-message',(_,level,message)=>console.log('GT_FIELD',message));
    const html='<title>GhostType-Test</title><div id="field" contenteditable="true" style="font:18px sans-serif;height:180px"><p><br></p></div><script>field.addEventListener("input",()=>console.log(field.innerText));field.focus()</script>';
    win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));
    win.removeMenu();
});
