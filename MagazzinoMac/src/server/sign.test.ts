import { signXML } from './sign';
(async ()=>{
  const path = 'test.xml';
  require('fs').writeFileSync(path, '<test/>');
  try {
    const out = await signXML(path);
    console.log('Signed:', out);
  } catch (e){
    console.error('Sign error', e);
  }
})();
