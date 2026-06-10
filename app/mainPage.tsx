"use client"

import { useState, useRef, useEffect } from "react"
import { Canvas } from "@react-three/fiber"
import { OrbitControls } from "@react-three/drei"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Slider } from "@/components/ui/slider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AlertCircle, Home, RotateCcw, Lock, Unlock } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Joystick } from "./ai/joystick"
import { RobotArm } from "./ai/robot-arm"
import { Preset, PresetManager } from "./ai/preset-manager"
import { requestData, webSocketClient } from "@/lib/wss"
import { GamepadManager } from "@/lib/gamepad"
import Settings from "./settings"
import { ToastContainer, toast } from 'react-toastify';
import { SequenceEditor } from "./ai/sequence"
import { Estop } from "@/components/estop"


export const statusColorMap: Record<string, string> = {
    Ready: "bg-green-500",
    Moving: "bg-blue-500",
    Homing: "bg-blue-500",
    Locked: "bg-yellow-500",
    Unlocked: "bg-green-500",
    "Loading Preset": "bg-blue-500",
    "EMERGENCY STOP": "bg-red-500",
}
type args = {
    connected: boolean,
    connecting: boolean,
    client: webSocketClient,
    heartbeatCounter: number
}

export default function RobotArmControl({ connected, connecting, client, heartbeatCounter }: args) {
    // State for the 6 degrees of freedom
    const [joints, setJoints] = useState([0, 0, 0, 0, 0, 0])
    const [actualJoints, setActualJoints] = useState([0, 0, 0, 0, 0, 0])
    const [jointsLimits, setJointsLimits] = useState([[-170, 170], [0, 90], [-90, 90], [-90, 90], [-180, 180], [-180, 180]])
    const [status, setStatus] = useState<"Ready" | "Moving">("Ready")
    const [isLocked, setIsLocked] = useState(false)
    const [activeTab, setActiveTab] = useState("joysticks")
    const [activeControlTab, setActiveControlTab] = useState("controls")

    const [enableMove, setEnableMove] = useState(false)
    const [enableDrivers, setEnableDrivers] = useState(false)

    const [gamepadConnected, setGamepadConnected] = useState(false)
    const gamepadConnectedRef = useRef(gamepadConnected);
    const [gamepadEnabled, setGamepadEnabled] = useState(false)
    const gamepadEnabledRef = useRef(gamepadEnabled);

    const [endstop1, setEndstop1] = useState(false)
    const [endstop2, setEndstop2] = useState(false)
    const [endstop3, setEndstop3] = useState(false)
    const [endstop4, setEndstop4] = useState(false)
    const [endstop5, setEndstop5] = useState(false)

    const [homingBase, setHomingBase] = useState(false)
    const [homingArm1, setHomingArm1] = useState(false)
    const [homingArm2, setHomingArm2] = useState(false)
    const [homingArm3, setHomingArm3] = useState(false)
    const [homingGripper, setHomingGripper] = useState(false)
    const [estop, setEstop] = useState(false)
    const [current, setCurrent] = useState(0.0)

    const sequenceStepRef = useRef<() => void | undefined>(undefined);
    const movingTimeoutRef = useRef<NodeJS.Timeout | null>(setTimeout(() => { }, 1000))

    useEffect(() => {
        if (status === 'Ready' && sequenceStepRef.current) {
            sequenceStepRef.current();
            sequenceStepRef.current = undefined;
        }
        if (status === 'Ready' && (homingBase || homingArm1 || homingArm2 || homingArm3 || homingGripper)) {
            //when done homing
            setEnableMove(false)
            moveToRealLocation()

        }
    }, [status]);

    const [presets, setPresets] = useState<Preset[]>(() => {
        // Load presets from localStorage on initial render
        if (typeof window !== "undefined") {
            const savedPresets = localStorage.getItem("robotArmPresets")
            return savedPresets ? JSON.parse(savedPresets) : []
        }
        return []
    })

    // Function to update a specific joint value
    const updateJoint = (index: number, value: number, isRelative = false) => {
        if (isLocked) return

        setJoints((prevJoints) => {
            const newJoints = [...prevJoints]

            const jointLimits = jointsLimits[index]
            const min = jointLimits[0]
            const max = jointLimits[1]

            // In relative mode, add the value to the current position
            // and ensure it stays within -180 to 180 range
            let newValue = newJoints[index] + value
            if (newValue > max) {
                newValue = max
            }
            if (newValue < min) {
                newValue = min
            }
            newJoints[index] = newValue

            return newJoints
        })

        if (status !== "Moving") {
            setStatus("Moving")
        }
    }

    // When joystick is released, set status back to ready after a delay

    const animationTimeout = useRef<NodeJS.Timeout>(setTimeout(() => { }, 1000))

    // Function to reset all joints to home position
    const resetToHome = () => {
        if (isLocked) return
        setJoints([0, 0, 0, 0, 0, 0])
    }

    // Function to toggle lock state
    const toggleLock = () => {
        setIsLocked(!isLocked)
    }

    // Function to simulate emergency stop
    const emergencyStop = () => {
        // In a real application, this would trigger an immediate stop of all motors
    }

    // Function to load a preset with animation
    const loadPreset = (positions: number[]) => {
        if (isLocked) return
        console.log("Loading Preset")
        console.log(positions)

        // Animate the transition to the new position
        const startPositions = [...joints]
        const endPositions = [...positions]
        const duration = 2000 // ms
        const steps = 200
        const stepDuration = duration / steps
        let step = 0
        const animate = () => {
            step++
            if (step <= steps) {
                const progress = step / steps
                const newPositions = startPositions.map((start, i) => {
                    const end = endPositions[i]
                    return start + (end - start) * progress
                })

                setJoints(newPositions)
                animationTimeout.current = setTimeout(animate, stepDuration)

            } else {
                setJoints(endPositions)
            }
        }
        if (animationTimeout.current) {
            clearTimeout(animationTimeout.current)
        }
        animate()
    }


    const runSequenceStep = async (positions: number[]) => {
        console.log("running sequence step")
        console.log(positions)
        return new Promise<void>(res => {
            setStatus('Moving');
            sequenceStepRef.current = res;
            // Animate the transition to the new position
            const startPositions = [...joints]
            const endPositions = [...positions]
            const duration = 2000 // ms
            const steps = 200
            const stepDuration = duration / steps
            let step = 0
            const animate = () => {
                step++
                if (step <= steps) {
                    const progress = step / steps
                    const newPositions = startPositions.map((start, i) => {
                        const end = endPositions[i]
                        return start + (end - start) * progress
                    })

                    setJoints(newPositions)
                    animationTimeout.current = setTimeout(animate, stepDuration)

                } else {
                    setJoints(endPositions)
                }
            }
            if (animationTimeout.current) {
                clearTimeout(animationTimeout.current)
            }
            animate()
        });


    }

    function getAndUpdatePositions() {
        const data: requestData = { action: "angles", content: null }
        client.sendWsRequest(data).then((response) => {
            const base = response.base
            const arm1 = response.arm1
            const arm2 = response.arm2
            const arm3 = response.arm3
            const gripper = response.gripper
            //console.log("got angles from arduino: ", [base,arm1,arm2,arm3,gripper,0])
            setActualJoints([base, arm1, arm2, arm3, gripper, 0]) // fix this 0
        })


    }

    function getAndUpdateEndstops() {
        const data: requestData = { action: "endstops", content: null }
        client.sendWsRequest(data).then((response) => {
            setEndstop1(response.endstop1)
            setEndstop2(response.endstop2)
            setEndstop3(response.endstop3)
            setEndstop4(response.endstop4)
            setEndstop5(response.endstop5)
        })
    }

    function getAndUpdateMoveEnableState() {
        const data: requestData = { action: "getenablemove", content: null }
        client.sendWsRequest(data).then((response) => {
            const state = response["state"];
            setEnableMove(state);
        })
    }

    function getAndUpdateDriverEnableState() {
        const data: requestData = { action: "getdriver", content: null }
        client.sendWsRequest(data).then((response) => {
            const state = response["state"];
            setEnableMove(state);
        })
    }

    function moveToRealLocation() {
        setJoints(actualJoints)

    }

    function toggleEnableMove() {
        const data: requestData = { action: "enablemove", content: { "state": !enableMove } }
        setEnableMove(a => !a)
        client.sendWsRequest(data)
    }

    function toggleEnableDriver() {
        const data: requestData = { action: "driver", content: { "state": !enableDrivers } }
        setEnableDrivers(a => !a)
        client.sendWsRequest(data)
    }

    function disableEnableDriver(){
        const data: requestData = { action: "driver", content: { "state": false } }
        setEnableDrivers(false)
        client.sendWsRequest(data)
    }

    function homeBase() {
        const data: requestData = { action: "homebase", content: null }
        client.sendWsRequest(data);
        updateJoint(0, 170)
        if (status !== "Moving") {
            setStatus("Moving")
        }
        setHomingBase(true)
    }

    function homeArm1() {
        const data: requestData = { action: "homearm1", content: null }
        client.sendWsRequest(data);
        updateJoint(1, 90)
        if (status !== "Moving") {
            setStatus("Moving")
        }
        setHomingArm1(true)
    }
    function homeArm2() {
        const data: requestData = { action: "homearm2", content: null }
        client.sendWsRequest(data);
        updateJoint(2, -90)
        if (status !== "Moving") {
            setStatus("Moving")
        }
        setHomingArm2(true)
    }
    function homeArm3() {
        const data: requestData = { action: "homearm3", content: null }
        client.sendWsRequest(data);
        updateJoint(3, -90)
        if (status !== "Moving") {
            setStatus("Moving")
        }
        setHomingArm3(true)
    }

    // gamepad
    function gamePadLeftStickX(position: number) {
        if (gamepadEnabledRef.current) {
            if (position > 0.25 || position < -0.25) {
                updateJoint(0, position * 0.2)
            }
        }
    }

    function gamePadLeftStickY(position: number) {
        if (gamepadEnabledRef.current) {
            if (position > 0.25 || position < -0.25) {
                updateJoint(1, position * 0.1)
            }
        }
    }

    function gamePadRightStickX(position: number) {
        if (gamepadEnabledRef.current) {
            if (position > 0.25 || position < -0.25) {
                updateJoint(2, position * 0.2)
            }
        }
    }

    function gamePadRightStickY(position: number) {
        if (gamepadEnabledRef.current) {
            if (position > 0.25 || position < -0.25) {
                updateJoint(3, position * 0.2)
            }
        }
    }
    function gamePadShoulderLeft(state: boolean) {
        if (gamepadEnabledRef.current) {
            if (state) {
                updateJoint(4, -0.4)
            }
        }
    }

    function gamePadShoulderRight(state: boolean) {
        if (gamepadEnabledRef.current) {
            if (state) {
                updateJoint(4, 0.4)
            }
        }
    }

    function getCurrent() {
        client.sendWsRequest({ "action": "current", content: null }).then((response) => {
            setCurrent(response["current"])
        })
    }

    function getEstop() {
        client.sendWsRequest({ "action": "estop", content: null }).then((response) => {
            if (response["estop"] == 0) {
                setEstop(true)
            } else {
                setEstop(false)
            }

        })
    }


    useEffect(() => {
        gamepadConnectedRef.current = gamepadConnected;
    }, [gamepadConnected]);

    useEffect(() => {
        gamepadEnabledRef.current = gamepadEnabled;
    }, [gamepadEnabled]);

    useEffect(() => {
        getAndUpdatePositions()
        getAndUpdateMoveEnableState()
        getAndUpdateDriverEnableState()
        const interval = setInterval(() => {
            getAndUpdatePositions()
            getAndUpdateEndstops()
            getCurrent()
            getEstop()
        }, 100);

        const manager = new GamepadManager();

        manager.setCallbacks({
            connection: (connected) => setGamepadConnected(connected),
            buttons: {
                0: (state) => { state ? setGamepadEnabled(a => !a) : {} },
                4: (state) => gamePadShoulderLeft(state),
                5: (state) => gamePadShoulderRight(state),
            },
            axes: {
                0: (value) => gamePadLeftStickX(value),
                1: (value) => gamePadLeftStickY(value),
                2: (value) => gamePadRightStickX(value),
                3: (value) => gamePadRightStickY(value),

            },
        });

        return () => {
            clearInterval(interval);
            if (animationTimeout.current) {
                clearTimeout(animationTimeout.current)
            }
            manager.destroy();
        }
    }, [])

    useEffect(() => {
        const data: requestData = { action: "move", content: { "base": joints[0], "arm1": joints[1], "arm2": joints[2], "arm3": joints[3], "gripper": joints[4] } }
        client.sendWsRequest(data)//.then(() => console.log("move received by arduino"))
    }, [joints])

    useEffect(() => {
        // check if there are any joints not in line with desired position
        let count = joints.filter((joint, index) => {
            let real = actualJoints[index]
            let diff = Math.abs(joint - real)
            if (diff > 1) {
                return true
            } else {
                return false
            }
        })
        // if not there set moving
        if (count.length > 0) {
            if (movingTimeoutRef.current) {
                clearTimeout(movingTimeoutRef.current);
                movingTimeoutRef.current = null;
            }
            if (status != "Moving") {
                setStatus("Moving")
            }
            // else start timer
        } else {
            if (status != "Ready" && !movingTimeoutRef.current) {
                console.log("done moving, starting timer")
                movingTimeoutRef.current = setTimeout(() => {
                    console.log("at position for 1000ms, done moving")
                    setStatus("Ready")
                }, 1000);
            }

        }
    }, [actualJoints])

    // Joint names for labels
    const jointNames = ["Base Rotation", "Shoulder", "Elbow", "Wrist Pitch", "Wrist Roll", "Gripper"]

    return (
        <div className="flex flex-col h-screen" >
            <div className="flex items-center justify-between p-4 border-b">
                <h1 className="text-2xl font-bold">Robot Arm Control Interface</h1>

                <div className="flex items-center gap-2">
                    <Badge >current: {current.toFixed(2).toString()}A power: {(current * 24).toFixed(1).toString()}W</Badge>
                    <Badge >endstops 1: {!endstop1 ? "closed" : ""} 2: {!endstop2 ? "closed" : ""} 3: {!endstop3 ? "closed" : ""} 4: {!endstop4 ? "closed" : ""} 5: {!endstop5 ? "closed" : ""}</Badge>
                    <Badge className={`${gamepadConnected ? gamepadEnabled ? "bg-green-500" : "bg-amber-600" : "bg-red-500"}`} >gamepad: {gamepadConnected ? gamepadEnabled ? "enabled" : "connected" : "disconnected"}</Badge>
                    <Badge className={`${connected ? heartbeatCounter == 0 ? "bg-green-500" : "bg-amber-600" : "bg-red-500"}`}>Connection: {connected ? heartbeatCounter == 0 ? "Connected" : `Failed heartbeats ${heartbeatCounter}` : "Not connected"}</Badge>
                    <Badge className={`${statusColorMap[status] || "bg-gray-500"}`}>Status: {status}</Badge>
                </div>
            </div>

            <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
                {/* 3D Visualization */}
                <div className="w-full md:w-2/3 h-1/2 md:h-full border-r">
                    <Estop
                        isOpen={estop}
                        onClose={() => setEstop(false)}
                        title="Emergency stop activated"
                        size="lg"
                    >
                        <div className="p-6 justify-center">
                            <Button className="w-xl" size={"lg"} onClick={() => disableEnableDriver()} variant={enableDrivers ? "default" : "outline"}>
                                disable drivers
                            </Button>
                        </div>
                    </Estop>
                    <Canvas camera={{ position: [5, 5, 5], fov: 50 }}>
                        <ambientLight intensity={3} />
                        <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} />
                        <pointLight position={[-10, -10, -10]} />
                        <RobotArm joints={joints} opacity={1} />
                        <RobotArm joints={actualJoints} opacity={0.5} />
                        <OrbitControls />
                        <gridHelper args={[10, 10]} />
                        <axesHelper args={[5]} />
                    </Canvas>
                </div>

                {/* Controls */}
                <div className="w-full md:w-1/3 h-1/2 md:h-full overflow-y-auto p-4">
                    <Tabs value={activeControlTab} onValueChange={setActiveControlTab} className="mb-6">
                        <TabsList className="w-full">
                            <TabsTrigger value="controls" className="flex-1">
                                Controls
                            </TabsTrigger>
                            <TabsTrigger value="presets" className="flex-1">
                                Presets
                            </TabsTrigger>
                            <TabsTrigger value="sequence" className="flex-1">
                                sequence
                            </TabsTrigger>
                            <TabsTrigger value="settings" className="flex-1">
                                Settings
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="controls" className="mt-4">
                            <Tabs value={activeTab} onValueChange={setActiveTab}>
                                <TabsList className="w-full">
                                    <TabsTrigger value="joysticks" className="flex-1">
                                        Joysticks
                                    </TabsTrigger>
                                </TabsList>

                                <TabsContent value="joysticks" className="space-y-4 mt-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        {joints.map((value, index) => (
                                            <Card key={index}>
                                                <CardHeader className="p-3">
                                                    <CardTitle className="text-sm">{jointNames[index]}</CardTitle>
                                                </CardHeader>
                                                <CardContent className="flex justify-center p-3">
                                                    <Joystick
                                                        value={value}
                                                        onChange={(val, isRelative) => updateJoint(index, val, isRelative)}
                                                        disabled={isLocked}
                                                    />
                                                </CardContent>
                                            </Card>
                                        ))}
                                    </div>
                                </TabsContent>

                                <TabsContent value="sliders" className="space-y-6 mt-4">
                                    {joints.map((value, index) => (
                                        <div key={index} className="space-y-2">
                                            <div className="flex justify-between">
                                                <span>{jointNames[index]}</span>
                                                <span className="font-mono">{value.toFixed(2)}°</span>
                                            </div>
                                            <Slider
                                                value={[value]}
                                                min={-180}
                                                max={180}
                                                step={1}
                                                disabled={isLocked}
                                                onValueChange={(vals) => updateJoint(index, vals[0])}
                                            />
                                        </div>
                                    ))}
                                </TabsContent>
                            </Tabs>

                            {/* Utility Buttons */}
                            <div className="grid grid-cols-2 gap-4 mt-6">
                                <Button onClick={resetToHome} disabled={isLocked}>
                                    <Home className="mr-2 h-4 w-4" />
                                    Home Position
                                </Button>
                                <Button onClick={toggleLock} variant={isLocked ? "outline" : "default"}>
                                    {isLocked ? (
                                        <>
                                            <Lock className="mr-2 h-4 w-4" />
                                            Locked
                                        </>
                                    ) : (
                                        <>
                                            <Unlock className="mr-2 h-4 w-4" />
                                            Unlocked
                                        </>
                                    )}
                                </Button>
                                <Button variant="outline" onClick={() => setJoints([0, 0, 0, 0, 0, 0])} disabled={isLocked}>
                                    <RotateCcw className="mr-2 h-4 w-4" />
                                    Reset
                                </Button>
                                <Button variant="outline" onClick={() => moveToRealLocation()}>
                                    move to real position
                                </Button>
                                <Button onClick={() => toggleEnableMove()} variant={enableMove ? "default" : "outline"}>
                                    {enableMove ? "disable move" : "enable move"}
                                </Button>
                                <Button onClick={() => toggleEnableDriver()} variant={enableDrivers ? "default" : "outline"}>
                                    {enableDrivers ? "disable drivers" : "enable drivers"}
                                </Button>

                                <Button onClick={() => setGamepadEnabled(a => !a)} variant={gamepadEnabled ? "default" : "outline"} disabled={!gamepadConnected}>
                                    Toggle gamepad
                                </Button>

                                <Button onClick={() => homeBase()} variant="outline">
                                    Home Base
                                </Button>
                                <Button onClick={() => homeArm1()} variant="outline">
                                    Home Arm1
                                </Button>
                                <Button onClick={() => homeArm2()} variant="outline">
                                    Home Arm2
                                </Button>
                                <Button onClick={() => homeArm3()} variant="outline">
                                    Home Arm3
                                </Button>
                            </div>
                        </TabsContent>

                        <TabsContent value="presets" className="mt-4">
                            <PresetManager currentPositions={joints} onLoadPreset={loadPreset} disabled={isLocked} presets={presets} setPresets={setPresets} />
                        </TabsContent>

                        <TabsContent value="sequence" className="mt-4">
                            <SequenceEditor currentPositions={joints} presets={presets} onExecuteStep={runSequenceStep} />
                        </TabsContent>

                        <TabsContent value="settings" className="mt-4">
                            <Settings client={client} />
                        </TabsContent>
                    </Tabs>


                </div>
            </div>
            <ToastContainer></ToastContainer>
        </div>
    )
}
