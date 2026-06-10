import { makeString } from "./utils";
import { toast } from 'react-toastify';

type message = {
    id: string,
    data: string,
}

export type moveData = {
    base: number,
    arm1: number,
    arm2: number,
    arm3: number,
    gripper:number
}

export type stateData = {
    state: boolean
}

export type settingsData = {
    "baseSpeed": number,
    "arm1Speed": number,
    "arm2Speed" :  number,
    "arm3Speed" :  number,
    "gripperSpeed" :  number,
    "p1": number, "i1": number, "d1": number,
    "p2": number, "i2": number, "d2": number,
    "p3": number, "i3": number, "d3": number,
    "p4": number, "i4": number, "d4": number,
    "p5": number, "i5": number, "d5": number,
}

export type requestData =
  | { action: "ping" | "heartbeat" | "getenablemove" | "angles" | "getdriver" | "endstops" | "getsettings" | "resetsettings" | "current" | "estop"; content: null }
  | {action: "homebase" | "homearm1" | "homearm2" | "homearm3" | "homegripper"; content: null }
  | { action: "enablemove"| "driver"; content: stateData }
  | { action: "move"; content: moveData }
  | { action: "savesettings"; content: settingsData }

type args = {
    setConnected: (arg0: boolean)=>void,
    setConnecting: (arg0: boolean)=>void,
    incrimentHeartbeatCounter: (reset: boolean)=>void,
    heartbeatCounter:number
}

let client:webSocketClient | undefined = undefined
export function getClient({setConnected,setConnecting,incrimentHeartbeatCounter,heartbeatCounter}:args):webSocketClient{
    if(client == undefined){
        client =  new webSocketClient({setConnected,setConnecting,incrimentHeartbeatCounter,heartbeatCounter});
        return client
    } else {
        return client
    }   
}

export class webSocketClient{

    ws: WebSocket
    private pendingResponses: Map<string, (data: any) => void> = new Map();
    setConnected: args["setConnected"]
    setConnecting: args["setConnecting"]
    incrimentHeartbeatCounter: args["incrimentHeartbeatCounter"]
    heartbeat: NodeJS.Timeout;
    heartbeatCounter: number = -1;
    ip: string = ""
    connected: boolean = false
    connecting: boolean = false
    
    constructor({setConnected,setConnecting,incrimentHeartbeatCounter,heartbeatCounter}:args){
        this.setConnected = setConnected
        this.setConnecting = setConnecting
        this.incrimentHeartbeatCounter = incrimentHeartbeatCounter
        this.heartbeatCounter = heartbeatCounter
    }

    forceConnect(){
        this.setConnected(true)
        this.connected = false
    }

    connect(){
        this.setConnecting(true)
        this.connecting = true
        this.ws = new WebSocket(`ws://${this.ip}:8080`)
        this.ws.addEventListener('open', () => {
        console.log('Connected to server');
        this.setupHeartbeat()
        this.sendHeartbeat()
        this.setConnecting(false)
        this.connecting = false
        
        
        });
        
        this.ws.addEventListener('message', (message) => {
            this.onWsMessage(message)
        });
        
        this.ws.addEventListener('error', (error) => {
        console.log(`Error occurred: ${JSON.stringify(error)}`);
        this.setConnecting(false)
        this.connecting = false
        toast.error("failed to connect to arduino!")
        });
        
        this.ws.addEventListener('close', () => {
        console.log('Disconnected from server');
        this.setConnecting(false)
        this.connecting = false
        });
    }

    onWsMessage(message:MessageEvent<any>){
        const messageJSON = JSON.parse(message.data)
        const data: message = {"id": messageJSON.id, "data": messageJSON}
        const resolver = this.pendingResponses.get(data.id);
        if (resolver) {
          resolver(data.data);
          this.pendingResponses.delete(data.id);
        }
    }

    sendWsRequest<T = any>(requestData: requestData, timeoutMs = 5000){
        if(this.connected || this.connecting){
        const id = makeString(12)
        const data = {...{"id":id},...requestData}

        return new Promise<T>((resolve, reject) => {
            const timeout = setTimeout(() => {
              this.pendingResponses.delete(id);
              reject(new Error(`Request timed out after ${timeoutMs}ms (id: ${id})`));
            }, timeoutMs);
        
            this.pendingResponses.set(id, (data) => {
              clearTimeout(timeout);
              resolve(data);
            });
        
            this.ws.send(JSON.stringify(data));
          });
        } else {
            console.log("tried to send message but not connected")
            return new Promise<T>((resolve, reject) => {})
            
        }
    }

    

    async spam(number: number){
        const startTime = performance.now()
        for (let index = 0; index < number; index++){
            await this.sendWsRequest({"action": "ping","content":null})
        }
        const endTime = performance.now()
        console.log(`can send ${number} requests in ${endTime - startTime} milliseconds`)
        console.log(`or ${(endTime - startTime)/number} ms per message`)
      }

    sendHeartbeat(){
        this.sendWsRequest({"action":"heartbeat","content":null}, 2000)
        .then(()=>{this.setConnected(true);this.connected = true;this.incrimentHeartbeatCounter(true)})
        .catch((reason)=> {
            this.incrimentHeartbeatCounter(false)
            console.log(`heartbeat failed counter at: ${this.heartbeatCounter}`); 
            if(this.heartbeatCounter > 3){
                console.log("To many failed heartbeats clossing connection")
                this.setConnected(false)
                this.connected = false
                clearInterval(this.heartbeat)
                this.ws.close()
                console.log("trying to reconnect")
                toast.info("trying to reconnect")
                clearInterval(this.heartbeat);
                this.connect()
            }
            
        
    })
    }

    setupHeartbeat(){
        console.log("heartbeat running")
        this.heartbeat = setInterval(()=>{
            this.sendHeartbeat()
            },4000)
    }

}