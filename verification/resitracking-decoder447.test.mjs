// QA only: inspect/execute the exact pinned UMD in memory from the npm registry.
// No runtime library is installed or written into the workspace or application.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {gunzipSync} from 'node:zlib';
try{
 const response=await fetch('https://registry.npmjs.org/@zxing%2flibrary/0.21.3');assert(response.ok);const meta=await response.json();assert.equal(meta.version,'0.21.3');
 const tar=gunzipSync(Buffer.from(await (await fetch(meta.dist.tarball)).arrayBuffer()));let js='';
 for(let p=0;p+512<=tar.length;){const name=tar.toString('utf8',p,p+100).replace(/\0.*$/s,''),size=parseInt(tar.toString('utf8',p+124,p+136).replace(/\0.*$/s,'').trim()||'0',8);if(name==='package/umd/index.min.js')js=tar.toString('utf8',p+512,p+512+size);p+=512+Math.ceil(size/512)*512;if(!name)break;}assert(js);
 const context={console,Uint8ClampedArray,TextDecoder,TextEncoder,setTimeout,clearTimeout,navigator:{userAgent:'node'}};context.window=context;context.self=context;vm.runInNewContext(js,context,{timeout:10000});const lib=context.ZXing;
 const names=['MultiFormatReader','RGBLuminanceSource','HybridBinarizer','BinaryBitmap','BarcodeFormat','DecodeHintType','NotFoundException'];assert(names.every(name=>!!lib[name]));
 function decode(luma,width,height,formats){const reader=new lib.MultiFormatReader(),hints=vm.runInNewContext('new Map()',context);hints.set(lib.DecodeHintType.POSSIBLE_FORMATS,formats);hints.set(lib.DecodeHintType.TRY_HARDER,true);reader.setHints(hints);return reader.decodeWithState(new lib.BinaryBitmap(new lib.HybridBinarizer(new lib.RGBLuminanceSource(luma,width,height)))).getText();}
 assert.throws(()=>decode(new Uint8ClampedArray(640*480).fill(255),640,480,[lib.BarcodeFormat.CODE_128]),error=>error instanceof lib.NotFoundException);
 const qr=new lib.QRCodeWriter().encode('JY447REALQR',lib.BarcodeFormat.QR_CODE,240,240,vm.runInNewContext('new Map()',context)),w=qr.getWidth(),h=qr.getHeight(),pixels=new Uint8ClampedArray(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)pixels[y*w+x]=qr.get(x,y)?0:255;
 assert.equal(decode(pixels,w,h,[lib.BarcodeFormat.QR_CODE]),'JY447REALQR');
 console.log('PASS actual pinned ZXing 0.21.3 UMD API, minified no-barcode exception handling and real QR matrix decoding using production luminance pipeline');
 const patterns=lib.Code128Reader.CODE_PATTERNS;assert(Array.isArray(patterns)&&patterns.length===107,'Code128 pattern table expected in pinned reader');
 const text='JY447001',data=[...text].map(c=>c.charCodeAt(0)-32),checksum=(104+data.reduce((sum,n,i)=>sum+n*(i+1),0))%103,values=[104,...data,checksum,106],bars=[];for(const value of values)for(const [i,n]of patterns[value].entries())for(let j=0;j<n;j++)bars.push(i%2===0?0:255);
 const scale=3,width=(bars.length+40)*scale,height=180,luma=new Uint8ClampedArray(width*height).fill(255);for(let y=12;y<height-12;y++)for(let x=0;x<bars.length*scale;x++)luma[y*width+20*scale+x]=bars[Math.floor(x/scale)];
 assert.equal(decode(luma,width,height,[lib.BarcodeFormat.CODE_128]),text);console.log('PASS actual CODE_128 shipping-waybill image decoding (start B, content, checksum, stop and quiet zones) through pinned decoder');
 console.log('This checks software/pixel decoding, not Safari camera permission, startup speed, physical barcode focus or real phone hardware.');
}catch(error){console.error('Pinned decoder QA:',error.name,error.message);process.exitCode=1;}
