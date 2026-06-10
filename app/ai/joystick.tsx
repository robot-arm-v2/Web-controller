"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"

interface JoystickProps {
  value: number
  onChange: (value: number, isRelative: boolean) => void
  disabled?: boolean
  size?: number
}

export function Joystick({ value, onChange, disabled = false, size = 100 }: JoystickProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [relativeMode, setRelativeMode] = useState(true)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const radius = size / 2
  const handleRadius = size / 8

  // Display the joystick handle based on current value
  useEffect(() => {
    if (!isDragging) {
      const angle = (value * Math.PI) / 180
      const distance = (radius - handleRadius) * 0.5
      setPosition({
        x: 0,
        y: 0,
      })
    }
  }, [value, isDragging, radius, handleRadius])

  // Start continuous movement when joystick is held
  useEffect(() => {
    // Clear any existing interval when component unmounts or dependencies change
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [])

  // Calculate joystick position and trigger onChange
  const updateJoystickPosition = (clientX: number, clientY: number) => {
    if (!containerRef.current) return

    const rect = containerRef.current.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2

    // Calculate position relative to center
    let x = clientX - centerX
    let y = clientY - centerY

    // Calculate distance from center
    const distance = Math.sqrt(x * x + y * y)
    const maxDistance = radius - handleRadius

    // Limit distance to joystick radius
    if (distance > maxDistance) {
      x = (x / distance) * maxDistance
      y = (y / distance) * maxDistance
    }

    // Update visual position
    setPosition({ x, y })

    // Calculate angle in degrees (-180 to 180)
    //const angle = Math.atan2(y, x) * (180 / Math.PI)

    if (relativeMode) {
      // In relative mode, start continuous movement
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }

      // Calculate speed factor based on distance from center (0-1)
      const speedFactor = distance / maxDistance

      // Only start interval if there's significant movement
      if (speedFactor > 0.1) {
        intervalRef.current = setInterval(() => {
          // Move 1-5 degrees per interval based on distance from center
          const movement = x > 0 ? 0.1 + speedFactor * 4 / 50 : -0.1 - speedFactor * 4 / 50
          onChange(movement, true)
        }, 1) // Update every 50ms
      }
    }
  }

  // Mouse event handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (disabled) return
    e.preventDefault()

    setIsDragging(true)
    updateJoystickPosition(e.clientX, e.clientY)

    document.addEventListener("mousemove", handleMouseMove)
    document.addEventListener("mouseup", handleMouseUp)
  }

  const handleMouseMove = (e: MouseEvent) => {
    //console.log("mouse drag")
    updateJoystickPosition(e.clientX, e.clientY)
    
  }

  const handleMouseUp = () => {
    setIsDragging(false)
    document.removeEventListener("mousemove", handleMouseMove)
    document.removeEventListener("mouseup", handleMouseUp)

    // Return joystick to center position
    setPosition({ x: 0, y: 0 })

    // Stop continuous movement
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }


  return (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={containerRef}
        className={`relative rounded-full border-2 ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
        style={{
          width: size,
          height: size,
          borderColor: isDragging ? "var(--primary)" : "var(--border)",
          backgroundColor: "var(--background)",
        }}
        onMouseDown={handleMouseDown}
        
      >
        {/* Crosshair */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-px h-full bg-gray-300 opacity-30"></div>
          <div className="h-px w-full bg-gray-300 opacity-30"></div>
        </div>

        {/* Handle */}
        <div
          className="absolute rounded-full bg-primary shadow-md flex items-center justify-center"
          style={{
            width: handleRadius * 2,
            height: handleRadius * 2,
            transform: `translate(${position.x}px, ${position.y}px)`,
            left: radius - handleRadius,
            top: radius - handleRadius,
            transition: isDragging ? "none" : "transform 0.2s ease-out",
          }}
        >
          <div className="w-1 h-1 rounded-full bg-white"></div>
        </div>

        {/* Value indicator */}
        <div className="absolute bottom-0 left-0 right-0 text-center text-xs font-mono opacity-70">
          {value.toFixed(0)}°
        </div>
      </div>


    </div>
  )
}
