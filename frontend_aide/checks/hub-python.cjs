// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {join,resolve}=require('node:path');
const backend=resolve(__dirname,'../../backend_tools');
const hubPython=join(backend,'.venv',...(process.platform==='win32'?['Scripts','python.exe']:['bin','python']));
const hubFixture=name=>join(backend,'checks',name);
module.exports={hubPython,hubFixture};
