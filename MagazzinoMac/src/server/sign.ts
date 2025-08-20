import { execa } from 'execa';
import fs from 'fs';
import path from 'path';
import cfg from './config';
import forge from 'node-forge';

/** Firma CAdES-BES producendo .p7m. Se method=openssl chiama openssl pkcs7, altrimenti usa node-forge (sperimentale). */
export async function signXML(xmlPath:string){
  const { method, p12Path, p12Password } = cfg.sign();
  const outPath = xmlPath + '.p7m';

  if (method === 'openssl'){
    // Estrae cert e key temporanee e firma
    const tmpDir = path.join(process.cwd(), 'tmp-sign');
    fs.mkdirSync(tmpDir, {recursive:true});
    const keyPem = path.join(tmpDir,'key.pem');
    const certPem = path.join(tmpDir,'cert.pem');
    await execa('openssl', ['pkcs12','-in',p12Path,'-passin',`pass:${p12Password}`,'-nocerts','-nodes','-out',keyPem]);
    await execa('openssl', ['pkcs12','-in',p12Path,'-passin',`pass:${p12Password}`,'-clcerts','-nokeys','-out',certPem]);
    await execa('openssl', ['smime','-sign','-binary','-in',xmlPath,'-signer',certPem,'-inkey',keyPem,'-outform','DER','-out',outPath]);
    return outPath;
  } else {
    // forge: crea PKCS#7 detached (semplificato)
    const p12Der = fs.readFileSync(p12Path).toString('binary');
    const p12Asn1 = forge.asn1.fromDer(p12Der);
    const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, p12Password);
    const bags = p12.getBags({bagType: forge.pki.oids.pkcs8ShroudedKeyBag});
    const keyObj = bags[forge.pki.oids.pkcs8ShroudedKeyBag][0];
    const key = keyObj.key;
    const certBag = p12.getBags({bagType: forge.pki.oids.certBag})[forge.pki.oids.certBag][0];
    const cert = certBag.cert;
    const p7 = forge.pkcs7.createSignedData();
    p7.content = forge.util.createBuffer(fs.readFileSync(xmlPath));
    p7.addCertificate(cert);
    p7.addSigner({key, certificate: cert, digestAlgorithm: forge.pki.oids.sha256});
    p7.sign();
    const der = forge.asn1.toDer(p7.toAsn1()).getBytes();
    fs.writeFileSync(outPath, Buffer.from(der, 'binary'));
    return outPath;
  }
}
