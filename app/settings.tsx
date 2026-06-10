import { ConfirmableButton } from "@/components/confirmButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { requestData, settingsData, webSocketClient } from "@/lib/wss";
import { useEffect, useState } from "react";
import { ToastContainer, toast } from 'react-toastify';

type jointspeed = {
    name: string;
    speed: number;
    max: number;
};

type pid = {
    name: string,
    p: number,
    i: number,
    d: number
}

type args = {
    client: webSocketClient,
}


export default function Settings({ client }: args) {

    const [jointSpeeds, setjointSpeeds] = useState<jointspeed[]>([{ speed: 1000, max: 10000, name: "base" }, { speed: 200, max: 600, name: "arm1" }, { speed: 500, max: 2000, name: "arm2" }, { speed: 3500, max: 6000, name: "arm3" }, { speed: 1000, max: 3000, name: "gripper" }]);
    const [pids, setPids] = useState<pid[]>([{ name: "base", p: 0, i: 0, d: 0 },{ name: "arm1", p: 0, i: 0, d: 0 },{ name: "arm2", p: 0, i: 0, d: 0 },{ name: "arm3", p: 0, i: 0, d: 0 },{ name: "gripper", p: 0, i: 0, d: 0 }])
    function updateSpeed(index: any, value: any) {
        const newSpeeds = jointSpeeds.map((speed, i) => {
            if (index === i) {
                //console.log("updated speed for ", jointSpeeds[i].name, " speed: ", value); 
                return { "speed": value, "max": speed.max, "name": speed.name }
            } else {
                return speed;
            }
        });
        //console.log("new speeds", JSON.stringify(newSpeeds));   
        setjointSpeeds(newSpeeds);
    };

    function loadFromArduino() {
        client.sendWsRequest({ "action": "getsettings", "content": null }).then((data) => {
            if(data.succes){
                const json = JSON.parse(data["settings"]);
                //console.log("settings", json);
                let baseSpeed = { "speed": json["baseSpeed"], "max": jointSpeeds[0].max, 'name': jointSpeeds[0].name };
                let arm1speed = { "speed": json["arm1Speed"], "max": jointSpeeds[1].max, 'name': jointSpeeds[1].name };
                let arm2speed = { "speed": json["arm2Speed"], "max": jointSpeeds[2].max, 'name': jointSpeeds[2].name };
                let arm3speed = { "speed": json["arm3Speed"], "max": jointSpeeds[3].max, 'name': jointSpeeds[3].name };
                let gripperspeed = { "speed": json["gripperSpeed"], "max": jointSpeeds[4].max, 'name': jointSpeeds[4].name };
                const newSpeeds: jointspeed[] = [baseSpeed, arm1speed, arm2speed, arm3speed, gripperspeed];
                setjointSpeeds(newSpeeds)
    
                let basePid: pid = {name: "base",p:json["p1"],i:json["i1"],d:json["d1"]}
                let arm1Pid: pid = {name: "arm1",p:json["p2"],i:json["i2"],d:json["d2"]}
                let arm2Pid: pid = {name: "arm2",p:json["p3"],i:json["i3"],d:json["d3"]}
                let arm3Pid: pid = {name: "arm3",p:json["p4"],i:json["i4"],d:json["d4"]}
                let gripperPid: pid = {name: "gripper",p:json["p5"],i:json["i5"],d:json["d5"]}
                const newPids: pid[] = [basePid,arm1Pid,arm2Pid,arm3Pid,gripperPid]
                setPids(newPids)
                toast.success("succesfully loaded settings")    
            } else {
                toast.error("failed load settings")
            }


        }).catch((error: any) => console.log("failed to get settings", error))

    };

    function saveToArduino() {
        const settings: settingsData = {
            "baseSpeed": jointSpeeds[0].speed,
            "arm1Speed": jointSpeeds[1].speed,
            "arm2Speed": jointSpeeds[2].speed,
            "arm3Speed": jointSpeeds[3].speed,
            "gripperSpeed": jointSpeeds[4].speed,
            "p1": pids[0].p, "i1": pids[0].i, "d1": pids[0].d,
            "p2": pids[1].p, "i2": pids[1].i, "d2": pids[1].d,
            "p3": pids[2].p, "i3": pids[2].i, "d3": pids[2].d,
            "p4": pids[3].p, "i4": pids[3].i, "d4": pids[3].d,
            "p5": pids[4].p, "i5": pids[4].i, "d5": pids[4].d,
        }
        const requestData: requestData = { "action": "savesettings", "content": settings }
        client.sendWsRequest(requestData).then((data) => {
            if(data.succes){
                toast.success("succesfully saved")    
            } else {
                toast.error("failed to save settings")
            }
            
        })
    }

    function updatePid(pid: pid) {
        const newPids: pid[] = pids.map((ExistingPid) => {
            if (ExistingPid.name == pid.name) {
                return { name: pid.name, p: pid.p, i: pid.i, d: pid.d }
            } else {
                return ExistingPid
            }
        })
        setPids(newPids)
    }


    function resetSettings(){
        client.sendWsRequest({"action":"resetsettings","content":null}).then((response)=>{
            toast.success("Reset saved settings")
            loadFromArduino()
        })
    }


    useEffect(() => {
        loadFromArduino();
    }, [])

    useEffect(() => {
        //console.log("jointSpeeds: ", jointSpeeds);
    }, [jointSpeeds])
    return (
        <div>
            {jointSpeeds.map((value, index) => (
                <div key={index} className="space-y-2">
                    <div className="flex justify-between">
                        <span className="text-lg font-bold " > {value.name}: </span>

                        <span>{jointSpeeds[index].speed}</span>
                    </div>
                    <Slider
                        value={[value.speed]}
                        min={0}
                        max={value.max}
                        step={1}
                        onValueChange={(vals) => updateSpeed(index, vals[0])}
                    />
                </div>
            ))}
            <div className="">
                {pids.map((value, index) => (
                    <div key={index} className="space-y-2 grid grid-cols-3 gap-2 w-full">

                        <div className="grid">
                            <div className="flex justify-between h-10">
                                <span className="text-lg font-bold " > {value.name} p: </span>
                            </div>
                            <Input
                                className="h-10"
                                id="edit-preset-description"
                                value={value.p}
                                onChange={(e) => { value.p = Number(e.target.value); updatePid(value) }}
                                placeholder={`${value.name} p:`}
                            />
                        </div>

                        <div className="grid">
                            <div className="flex justify-between h-10">
                                <span className="text-lg font-bold " > {value.name} i: </span>
                            </div>
                            <Input
                                className="h-10"
                                id="edit-preset-description"
                                value={value.i}
                                onChange={(e) => { value.i = Number(e.target.value); updatePid(value) }}
                                placeholder={`${value.name} i:`}
                            />
                        </div>

                        <div className="grid">
                            <div className="flex justify-between h-10">
                                <span className="text-lg font-bold " > {value.name} d: </span>
                            </div>
                            <Input
                                className="h-10"
                                id="edit-preset-description"
                                value={value.d}
                                onChange={(e) => { value.d = Number(e.target.value); updatePid(value) }}
                                placeholder={`${value.name} d:`}
                            />
                        </div>

                    </div>

                ))}

            </div>
            <div className="grid grid-cols-2 gap-4 mt-6">
                <Button onClick={loadFromArduino} >
                    Load from arduino
                </Button>
                <Button onClick={saveToArduino} >
                    Save
                </Button>
                <ConfirmableButton
                    onConfirm={resetSettings}
                    initialText={`reset to default`}
                    confirmText="are you sure?"
                    confirmVariant="destructive"
                    className="w-full"
                />
            </div>


        </div>
    )
}