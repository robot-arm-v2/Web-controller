"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface ConfirmableButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  onConfirm: () => void
  confirmText?: string
  initialText?: string
  confirmVariant?: "destructive" | "outline" | "secondary" | "ghost" | "link" | "default"
  initialVariant?: "destructive" | "outline" | "secondary" | "ghost" | "link" | "default"
  confirmTimeout?: number
  className?: string
}

export function ConfirmableButton({
  onConfirm,
  confirmText = "Confirm?",
  initialText = "Click me",
  confirmVariant = "destructive",
  initialVariant = "default",
  confirmTimeout = 3000,
  className,
  ...props
}: ConfirmableButtonProps) {
  const [needsConfirmation, setNeedsConfirmation] = useState(false)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  const handleClick = () => {
    if (!needsConfirmation) {
      setNeedsConfirmation(true)

      // Set timeout to reset the button state
      timeoutRef.current = setTimeout(() => {
        setNeedsConfirmation(false)
      }, confirmTimeout)
    } else {
      // Clear the timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
        timeoutRef.current = null
      }

      // Execute the confirmation action
      onConfirm()

      // Reset the button state
      setNeedsConfirmation(false)
    }
  }

  return (
    <Button
      variant={needsConfirmation ? confirmVariant : initialVariant}
      onClick={handleClick}
      className={cn(className)}
      {...props}
    >
      {needsConfirmation ? confirmText : initialText}
    </Button>
  )
}
