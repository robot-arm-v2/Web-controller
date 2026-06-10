import React, { useState } from "react";
import { Card, CardContent } from "./ui/card";

type args = {
    connected: boolean
}

export default function StatusCard({connected}:args){
    return (
        <div style={{position: "fixed","top":0,"left":0}}>
            <Card key={"status"} className="rounded-2xl shadow-md h-fit py-2 px-4">
              <CardContent className="p-1 h-fit">
              {connected ? 
              <p className="text-xl font-semibold mb-2 text-green-400">Connected</p>
              :
              <p className="text-xl font-semibold mb-2 text-red-400">Not connected</p>}
                
              </CardContent>
            </Card>
        </div>
    )
}