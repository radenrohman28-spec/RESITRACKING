// Generated locally with Web Audio: no external audio file or upload.
export const TONES={success:[[1046,0,.09],[1397,.11,.13]],duplicate:[[330,0,.12],[262,.18,.2]],error:[[165,0,.28]],warning:[[220,0,.12],[220,.2,.12],[165,.4,.2]]};
const KEY='resitracking-scan-sound-v1';
export class ScanAudio{
 constructor(){this.context=null;this.available=false;this.enabled=true;try{this.enabled=localStorage.getItem(KEY)!=='off';}catch{}}
 setEnabled(value){this.enabled=value;try{localStorage.setItem(KEY,value?'on':'off');}catch{}}
 async unlock(){
  try{const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio){this.available=false;return false;}
   if(!this.context||this.context.state==='closed')this.context=new Audio();
   if(this.context.state!=='running')await this.context.resume();
   this.available=this.context.state==='running';return this.available;
  }catch{this.available=false;return false;}
 }
 async play(kind){
  if(!this.enabled)return false;
  try{if(!(await this.unlock()))return false;const context=this.context,start=context.currentTime;
   for(const [frequency,offset,duration] of TONES[kind]||TONES.error){const oscillator=context.createOscillator(),gain=context.createGain();oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency,start+offset);gain.gain.setValueAtTime(0,start+offset);gain.gain.linearRampToValueAtTime(.18,start+offset+.008);gain.gain.linearRampToValueAtTime(0,start+offset+duration);oscillator.connect(gain);gain.connect(context.destination);oscillator.onended=()=>{try{oscillator.disconnect();gain.disconnect();}catch{}};oscillator.start(start+offset);oscillator.stop(start+offset+duration+.01);}return true;
  }catch{this.available=false;return false;}
 }
 close(){try{this.context?.close()?.catch?.(()=>{});}catch{}this.context=null;this.available=false;}
}
