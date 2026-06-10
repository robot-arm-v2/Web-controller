'use client'
import React, { useEffect, useState } from "react";
import { getClient } from "@/lib/wss";
import { useTheme } from "next-themes";
import ConnectPage from "@/app/connectPage";
import { AnimatePresence, motion } from 'framer-motion';
import MainPage from "./mainPage";




export default function mainScreen() {
  const { setTheme } = useTheme()
  setTheme("dark")
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [page, setPage] = useState('connect');
  const [heartbeatCounter, setHeartbeatCounter] = useState(0)

  function setConnectedMid(state: boolean) {
    setConnected(state)
    if (state == true) {
      setPage("main")
    } else {
      setPage("connect")
    }
  }
  function setConnectingMid(state: boolean) {
    setConnecting(state)
  }
  function incrimentHeartbeatCounter(reset: boolean=false) {
    if(reset){
      setHeartbeatCounter(0)
    } else {
      setHeartbeatCounter(counter => counter + 1)
    }
    
  }

  const client = getClient({ "setConnected": setConnectedMid, "setConnecting": setConnectingMid, "heartbeatCounter": heartbeatCounter, "incrimentHeartbeatCounter": incrimentHeartbeatCounter })

  function renderPage() {
    if (page == "connect") {
      return <ConnectPage connected={connected} connecting={connecting} client={client}></ConnectPage>
    } else if (page == "main") {
      return <MainPage connected={connected} connecting={connecting} client={client} heartbeatCounter={heartbeatCounter}></MainPage>
    }
  }

  useEffect(() => {
    client.heartbeatCounter = heartbeatCounter
  }, [heartbeatCounter])

  useEffect(() => {
    setHeartbeatCounter(0)
  }, [connected])

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{"overflow":"hidden"}}>
      <AnimatePresence mode="wait">
        <motion.div
          key={page}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          style={{ "width": "100%", "height": "100%" }}
        >
          {renderPage()}
        </motion.div>
      </AnimatePresence>

    </div>
  );
}