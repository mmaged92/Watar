// Worklet output stays silent. Only a short analysis window is transferred locally.
class Listener extends AudioWorkletProcessor{
 constructor(){
 super()
 this.buffer=new Float32Array(sampleRate>55000?4096:2048)
 this.filled=0
 this.hop=this.buffer.length/2
 }
 process(inputs){
 const x=inputs[0]?.[0]
 if(!x)return true
 for(let i=0;i<x.length;i++){
 this.buffer[this.filled++]=x[i]
 if(this.filled===this.buffer.length){
 this.port.postMessage({samples:this.buffer,time:(currentFrame+i+1-this.hop)/sampleRate})
 this.buffer.copyWithin(0,this.hop)
 this.filled=this.hop
 }
 }
 return true
 }
}
registerProcessor('watar-listener',Listener)
