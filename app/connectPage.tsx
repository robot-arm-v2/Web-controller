'use client'
import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { getClient, webSocketClient } from "@/lib/wss";
import { useTheme } from "next-themes";
import CircleLoader from "react-spinners/BeatLoader";
import { ToastContainer, toast } from 'react-toastify';
import { AlertCircle, Home, RotateCcw, Lock, Unlock } from "lucide-react"
import { Badge } from "@/components/ui/badge";
import { statusColorMap } from "./mainPage";
import { Input } from "@/components/ui/input";


type args = {
  connected: boolean,
  connecting: boolean,
  client: webSocketClient,
}

export default function ConnectPage({ connected, connecting, client }: args) {

  const [ip, setIp] = useState("")

  function saveIp(){
    localStorage.setItem("ip",ip)
  }


  useEffect(() => {
    if(ip != ""){
      client.ip = ip
      localStorage.setItem("ip",ip)
    }

}, [ip])

  useEffect(() => {
    const ip = localStorage.getItem("ip")
    console.log(ip)
    if(ip != null){
      setIp(ip)
    }
  }, [])


  return (
    <div className="min-h-screen flexitems-center justify-center p-4">
      <div className="flex items-center justify-between p-4 border-b">
        <h1 className="text-2xl font-bold">Robot Arm Control Interface</h1>
        <div className="flex items-center gap-2">
          <Badge className={`${connected ? "bg-green-500" : "bg-red-500"}`}>Connection: {connected ? "Connected" : "Not connected"}</Badge>
          <Badge className={`${statusColorMap.Locked || "bg-gray-500"}`}>Status: Locked</Badge>
          <Button variant="destructive" size="sm" className="bg-red-600 hover:bg-red-700" disabled={true}>
            <AlertCircle className="mr-2 h-4 w-4" />
            Emergency Stop
          </Button>
        </div>
      </div>
      <div className="flex items-center justify-between p-4 border-b">

        <Input
          id="preset-name"
          value={ip}
          onChange={(e) => setIp(e.target.value)}
          placeholder="Enter a name for this position"
        />
        <Button className="text-lg px-6 py-3" onClick={() => {client.connect(),saveIp()}}>
          {connecting ? <CircleLoader
            color={"#4e4e4e"}
            loading={connecting}
            size={20}
            aria-label="Loading Spinner"
            data-testid="loader"
          /> : "Connect"}
        </Button>

        <Button className="text-lg px-6 py-3" onClick={() => client.forceConnect()}>
          {connecting ? <CircleLoader
            color={"#4e4e4e"}
            loading={connecting}
            size={20}
            aria-label="Loading Spinner"
            data-testid="loader"
          /> : "force connect"}
        </Button>
      </div>
      <ToastContainer></ToastContainer>
    </div>
  );
}