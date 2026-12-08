(function(){
  /* Courses tree = data/shells.json < data/course-shells.json < server content
   * (/api/research/content: acceptance-only test lessons on the verified Preview, and the
   * Teacher/Admin overlay). When the server store answers, it is authoritative and old
   * browser-only shell edits are ignored. */
  async function serverContent(){
    try{
      const r=await fetch('/api/research/content',{credentials:'same-origin',cache:'no-store'});
      if(!r.ok)return {shells:[],storage:false,actor:null,acceptance:false};
      return await r.json();
    }catch{return {shells:[],storage:false,actor:null,acceptance:false};}
  }
  window.ELEAPContent={shells:[],storage:false,actor:null,acceptance:false,policy:null};
  window.ELEAPContentReload=async function(){
    const c=await serverContent();
    Object.assign(window.ELEAPContent,{shells:c.shells||[],storage:c.storage===true,actor:c.actor||null,acceptance:c.acceptance===true});
    return window.ELEAPContent;
  };
  window.ELEAPCourseShellExtensionReady=(async function(){
    try{
      const [r]=await Promise.all([fetch('data/course-shells.json',{cache:'no-store'}),window.ELEAPContentReload(),
        import('./content/content-policy.js').then(m=>{window.ELEAPContent.policy=m;}).catch(()=>{})]);
      if(!r.ok)throw new Error(`course-shells.json: ${r.status}`);
      const ext=await r.json();
      const mgr=window.ELEAPShellManager;
      if(!mgr||typeof mgr.load!=='function')throw new Error('ELEAPShellManager.load unavailable');
      if(mgr.__courseShellExtensionInstalled)return true;
      const baseLoad=mgr.load.bind(mgr);
      mgr.load=function(baseShells){
        const byId=new Map((baseShells||[]).map(x=>[x.id,x]));
        (ext.shells||[]).forEach(x=>byId.set(x.id,x));
        mgr.serverAuthoritative=window.ELEAPContent.storage;
        // Overlay entries may be partial ({id,name}); merge them field by field.
        (window.ELEAPContent.shells||[]).forEach(x=>byId.set(x.id,{...(byId.get(x.id)||{}),...x}));
        return baseLoad([...byId.values()]);
      };
      mgr.__courseShellExtensionInstalled=true;
      return true;
    }catch(err){
      console.error('Course shell extension failed to load',err);
      return false;
    }
  })();
})();
