"use client"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Play, Pause, Square, Save, Trash2, Edit, Plus, ArrowUp, ArrowDown, Clock, List, RotateCcw, Check, X, Copy, Loader2 } from 'lucide-react'
import { Badge } from "@/components/ui/badge"
import { Slider } from "@/components/ui/slider"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Preset } from "./preset-manager"

export interface SequenceStep {
  id: string
  type: "position" | "delay"
  positions?: number[]
  delay?: number // in milliseconds
  name?: string
}

export interface Sequence {
  id: string
  name: string
  description?: string
  steps: SequenceStep[]
  timestamp: number
}

interface SequenceEditorProps {
  currentPositions: number[]
  presets: Preset[]
  onExecuteStep: (positions: number[]) => Promise<void>
  disabled?: boolean
}

export function SequenceEditor({ 
  currentPositions, 
  presets, 
  onExecuteStep, 
  disabled = false 
}: SequenceEditorProps) {
  const [sequences, setSequences] = useState<Sequence[]>(() => {
    // Load sequences from localStorage on initial render
    if (typeof window !== "undefined") {
      const savedSequences = localStorage.getItem("robotArmSequences")
      return savedSequences ? JSON.parse(savedSequences) : []
    }
    return []
  })

  const [activeSequence, setActiveSequence] = useState<Sequence | null>(null)
  const [editingSequence, setEditingSequence] = useState<Sequence | null>(null)
  const [sequenceToDelete, setSequenceToDelete] = useState<Sequence | null>(null)
  const [newSequenceName, setNewSequenceName] = useState("")
  const [newSequenceDescription, setNewSequenceDescription] = useState("")
  const [isCreatingSequence, setIsCreatingSequence] = useState(false)
  const [isEditingStep, setIsEditingStep] = useState(false)
  const [currentStepIndex, setCurrentStepIndex] = useState(-1)
  const [editingStepIndex, setEditingStepIndex] = useState(-1)
  const [newDelayTime, setNewDelayTime] = useState(1000) // Default 1 second
  const [isPlaying, setIsPlaying] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [activeTab, setActiveTab] = useState("sequences")
  const [executionSpeed, setExecutionSpeed] = useState(1) // 1x speed by default

  // Reference to keep track of the execution timeout
  const executionTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Save sequences to localStorage whenever they change
  const saveSequencesToStorage = (updatedSequences: Sequence[]) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("robotArmSequences", JSON.stringify(updatedSequences))
    }
  }

  // Create a new sequence
  const createSequence = () => {
    if (!newSequenceName.trim()) return

    const newSequence: Sequence = {
      id: Date.now().toString(),
      name: newSequenceName,
      description: newSequenceDescription || undefined,
      steps: [],
      timestamp: Date.now(),
    }

    const updatedSequences = [...sequences, newSequence]
    setSequences(updatedSequences)
    saveSequencesToStorage(updatedSequences)
    setActiveSequence(newSequence)
    setNewSequenceName("")
    setNewSequenceDescription("")
    setIsCreatingSequence(false)
    setActiveTab("editor")
  }

  // Update an existing sequence
  const updateSequence = () => {
    if (!editingSequence || !editingSequence.name.trim()) return

    const updatedSequences = sequences.map((seq) => 
      seq.id === editingSequence.id ? editingSequence : seq
    )

    setSequences(updatedSequences)
    saveSequencesToStorage(updatedSequences)
    setActiveSequence(editingSequence)
    setEditingSequence(null)
  }

  // Delete a sequence
  const deleteSequence = () => {
    if (!sequenceToDelete) return

    const updatedSequences = sequences.filter((seq) => seq.id !== sequenceToDelete.id)
    setSequences(updatedSequences)
    saveSequencesToStorage(updatedSequences)
    
    if (activeSequence?.id === sequenceToDelete.id) {
      setActiveSequence(null)
    }
    
    setSequenceToDelete(null)
  }

  // Add current position as a step
  const addCurrentPositionStep = () => {
    if (!activeSequence) return

    const newStep: SequenceStep = {
      id: Date.now().toString(),
      type: "position",
      positions: [...currentPositions],
      name: `Position ${activeSequence.steps.filter(s => s.type === "position").length + 1}`
    }

    const updatedSteps = [...activeSequence.steps, newStep]
    const updatedSequence = { ...activeSequence, steps: updatedSteps }
    
    updateActiveSequence(updatedSequence)
  }

  // Add a preset as a step
  const addPresetStep = (preset: Preset) => {
    if (!activeSequence) return

    const newStep: SequenceStep = {
      id: Date.now().toString(),
      type: "position",
      positions: [...preset.positions],
      name: preset.name
    }

    const updatedSteps = [...activeSequence.steps, newStep]
    const updatedSequence = { ...activeSequence, steps: updatedSteps }
    
    updateActiveSequence(updatedSequence)
  }

  // Add a delay step
  const addDelayStep = () => {
    if (!activeSequence) return

    const newStep: SequenceStep = {
      id: Date.now().toString(),
      type: "delay",
      delay: newDelayTime
    }

    const updatedSteps = [...activeSequence.steps, newStep]
    const updatedSequence = { ...activeSequence, steps: updatedSteps }
    
    updateActiveSequence(updatedSequence)
    setNewDelayTime(1000) // Reset to default
  }

  // Update a step
  const updateStep = (index: number, updatedStep: SequenceStep) => {
    if (!activeSequence) return

    const updatedSteps = [...activeSequence.steps]
    updatedSteps[index] = updatedStep
    
    const updatedSequence = { ...activeSequence, steps: updatedSteps }
    updateActiveSequence(updatedSequence)
  }

  // Delete a step
  const deleteStep = (index: number) => {
    if (!activeSequence) return

    const updatedSteps = activeSequence.steps.filter((_, i) => i !== index)
    const updatedSequence = { ...activeSequence, steps: updatedSteps }
    
    updateActiveSequence(updatedSequence)
  }

  // Move a step up in the sequence
  const moveStepUp = (index: number) => {
    if (!activeSequence || index <= 0) return

    const updatedSteps = [...activeSequence.steps]
    const temp = updatedSteps[index]
    updatedSteps[index] = updatedSteps[index - 1]
    updatedSteps[index - 1] = temp

    const updatedSequence = { ...activeSequence, steps: updatedSteps }
    updateActiveSequence(updatedSequence)
  }

  // Move a step down in the sequence
  const moveStepDown = (index: number) => {
    if (!activeSequence || index >= activeSequence.steps.length - 1) return

    const updatedSteps = [...activeSequence.steps]
    const temp = updatedSteps[index]
    updatedSteps[index] = updatedSteps[index + 1]
    updatedSteps[index + 1] = temp

    const updatedSequence = { ...activeSequence, steps: updatedSteps }
    updateActiveSequence(updatedSequence)
  }

  // Update the active sequence and save to storage
  const updateActiveSequence = (updatedSequence: Sequence) => {
    setActiveSequence(updatedSequence)
    
    const updatedSequences = sequences.map((seq) => 
      seq.id === updatedSequence.id ? updatedSequence : seq
    )
    
    setSequences(updatedSequences)
    saveSequencesToStorage(updatedSequences)
  }

  // Execute the sequence
  const executeSequence = async () => {
    if (!activeSequence || activeSequence.steps.length === 0 || disabled) return
    console.log("starting the sequence")
    setIsPlaying(true)
    setIsPaused(false)
    setCurrentStepIndex(0)
    
  }

    useEffect(() => {
        if(currentStepIndex == 0){
            console.log("step index 0, starting sequence...")
            executeFromStep(0)
        }
      }, [currentStepIndex]);

  // Execute from a specific step
  const executeFromStep = async (startIndex: number) => {
    if (!activeSequence || startIndex >= activeSequence.steps.length || !isPlaying) {
        console.log("stopping sequence")
      setIsPlaying(false)
      setIsPaused(false)
      setCurrentStepIndex(-1)
      return
    }

    const step = activeSequence.steps[startIndex]
    setCurrentStepIndex(startIndex)

    try {
      if (step.type === "position" && step.positions) {
        // Execute position step
        await onExecuteStep(step.positions)
      } else if (step.type === "delay" && step.delay) {
        const adjustedDelay = step.delay / executionSpeed
        await new Promise(resolve => {
          executionTimeoutRef.current = setTimeout(resolve, adjustedDelay)
        })
      }

      // If still playing and not paused, move to next step
      if (isPlaying && !isPaused) {
        const nextIndex = startIndex + 1
        if (nextIndex < activeSequence.steps.length) {
          await executeFromStep(nextIndex)
        } else {
          // Sequence completed
          setIsPlaying(false)
          setCurrentStepIndex(-1)
        }
      }
    } catch (error) {
      console.error("Error executing sequence step:", error)
      setIsPlaying(false)
      setIsPaused(false)
      setCurrentStepIndex(-1)
    }
  }

  // Pause sequence execution
  const pauseExecution = () => {
    setIsPaused(true)
    if (executionTimeoutRef.current) {
      clearTimeout(executionTimeoutRef.current)
    }
  }

  // Resume sequence execution
  const resumeExecution = async () => {
    if (currentStepIndex >= 0) {
      setIsPaused(false)
      await executeFromStep(currentStepIndex)
    }
  }

  // Stop sequence execution
  const stopExecution = () => {
    setIsPlaying(false)
    setIsPaused(false)
    setCurrentStepIndex(-1)
    if (executionTimeoutRef.current) {
      clearTimeout(executionTimeoutRef.current)
    }
  }

  // Format time for display
  const formatTime = (ms: number) => {
    if (ms < 1000) return `${ms}ms`
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`
    const minutes = Math.floor(ms / 60000)
    const seconds = ((ms % 60000) / 1000).toFixed(1)
    return `${minutes}m ${seconds}s`
  }

  // Format date for display
  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString()
  }

  // Duplicate a sequence
  const duplicateSequence = (sequence: Sequence) => {
    const newSequence: Sequence = {
      ...sequence,
      id: Date.now().toString(),
      name: `${sequence.name} (Copy)`,
      timestamp: Date.now()
    }

    const updatedSequences = [...sequences, newSequence]
    setSequences(updatedSequences)
    saveSequencesToStorage(updatedSequences)
  }

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full">
          <TabsTrigger value="sequences" className="flex-1">Sequences</TabsTrigger>
          <TabsTrigger 
            value="editor" 
            className="flex-1"
            disabled={!activeSequence}
          >
            Sequence Editor
          </TabsTrigger>
        </TabsList>

        {/* Sequences List Tab */}
        <TabsContent value="sequences" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-medium">Saved Sequences</h3>
            <Button 
              onClick={() => setIsCreatingSequence(true)} 
              disabled={disabled}
              size="sm"
            >
              <Plus className="h-4 w-4 mr-2" />
              Create Sequence
            </Button>
          </div>

          {sequences.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No sequences created yet.</p>
              <p className="text-sm">Create a new sequence to get started.</p>
            </div>
          ) : (
            <ScrollArea className="h-[400px]">
              <div className="space-y-3">
                {sequences.map((sequence) => (
                  <Card key={sequence.id} className={activeSequence?.id === sequence.id ? "border-primary" : ""}>
                    <CardHeader className="py-3 px-4">
                      <div className="flex justify-between items-start">
                        <CardTitle className="text-base">{sequence.name}</CardTitle>
                        <div className="flex space-x-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              setEditingSequence({...sequence})
                            }}
                          >
                            <Edit className="h-4 w-4" />
                            <span className="sr-only">Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => duplicateSequence(sequence)}
                          >
                            <Copy className="h-4 w-4" />
                            <span className="sr-only">Duplicate</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => setSequenceToDelete(sequence)}
                          >
                            <Trash2 className="h-4 w-4" />
                            <span className="sr-only">Delete</span>
                          </Button>
                        </div>
                      </div>
                      <div className="flex justify-between items-center mt-1">
                        <p className="text-xs text-muted-foreground">
                          {sequence.steps.length} steps • Created {formatDate(sequence.timestamp)}
                        </p>
                        <Badge variant="outline" className="text-xs">
                          {sequence.steps.filter(s => s.type === "position").length} positions, 
                          {sequence.steps.filter(s => s.type === "delay").length} delays
                        </Badge>
                      </div>
                    </CardHeader>
                    {sequence.description && (
                      <CardContent className="py-0 px-4">
                        <p className="text-sm text-muted-foreground">{sequence.description}</p>
                      </CardContent>
                    )}
                    <CardFooter className="py-3 px-4 flex gap-2">
                      <Button
                        variant="default"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setActiveSequence(sequence)
                          setActiveTab("editor")
                        }}
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setActiveSequence(sequence)
                          executeSequence()
                        }}
                        disabled={disabled || sequence.steps.length === 0}
                      >
                        <Play className="h-4 w-4 mr-2" />
                        Run
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          )}
        </TabsContent>

        {/* Sequence Editor Tab */}
        <TabsContent value="editor" className="space-y-4">
          {activeSequence && (
            <>
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-medium">{activeSequence.name}</h3>
                  {activeSequence.description && (
                    <p className="text-sm text-muted-foreground">{activeSequence.description}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingSequence({...activeSequence})}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Edit Details
                  </Button>
                </div>
              </div>

              {/* Sequence Execution Controls */}
              <Card>
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-sm">Execution Controls</CardTitle>
                </CardHeader>
                <CardContent className="py-2 px-4">
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                      <div className="text-sm">Execution Speed:</div>
                      <div className="flex items-center gap-2 w-1/2">
                        <Slider
                          value={[executionSpeed]}
                          min={0.1}
                          max={5}
                          step={0.1}
                          onValueChange={(value) => setExecutionSpeed(value[0])}
                          disabled={isPlaying}
                        />
                        <span className="text-sm font-mono w-12">{executionSpeed.toFixed(1)}x</span>
                      </div>
                    </div>
                    
                    <div className="flex justify-between gap-2">
                      {isPlaying ? (
                        <>
                          {isPaused ? (
                            <Button 
                              variant="default" 
                              className="flex-1"
                              onClick={resumeExecution}
                              disabled={disabled}
                            >
                              <Play className="h-4 w-4 mr-2" />
                              Resume
                            </Button>
                          ) : (
                            <Button 
                              variant="outline" 
                              className="flex-1"
                              onClick={pauseExecution}
                              disabled={disabled}
                            >
                              <Pause className="h-4 w-4 mr-2" />
                              Pause
                            </Button>
                          )}
                          <Button 
                            variant="destructive" 
                            className="flex-1"
                            onClick={stopExecution}
                          >
                            <Square className="h-4 w-4 mr-2" />
                            Stop
                          </Button>
                        </>
                      ) : (
                        <Button 
                          variant="default" 
                          className="flex-1"
                          onClick={executeSequence}
                          disabled={disabled || activeSequence.steps.length === 0}
                        >
                          <Play className="h-4 w-4 mr-2" />
                          Run Sequence
                        </Button>
                      )}
                    </div>
                    
                    {isPlaying && currentStepIndex >= 0 && (
                      <div className="text-sm">
                        <div className="flex justify-between mb-1">
                          <span>Current step:</span>
                          <Badge variant="outline">
                            {currentStepIndex + 1} of {activeSequence.steps.length}
                          </Badge>
                        </div>
                        <div className="bg-muted rounded-md p-2">
                          {activeSequence.steps[currentStepIndex].type === "position" ? (
                            <div className="flex items-center">
                              <List className="h-4 w-4 mr-2 text-primary" />
                              <span>
                                {activeSequence.steps[currentStepIndex].name || 
                                  `Position ${currentStepIndex + 1}`}
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center">
                              <Clock className="h-4 w-4 mr-2 text-primary" />
                              <span>
                                Delay: {formatTime(activeSequence.steps[currentStepIndex].delay || 0)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Add Steps Controls */}
              <Card>
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-sm">Add Steps</CardTitle>
                </CardHeader>
                <CardContent className="py-2 px-4">
                  <div className="flex flex-col gap-3">
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        className="flex-1"
                        onClick={addCurrentPositionStep}
                        disabled={disabled || isPlaying}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Add Current Position
                      </Button>
                      
                      <div className="flex items-center gap-2 flex-1">
                        <Input
                          type="number"
                          value={newDelayTime}
                          onChange={(e) => setNewDelayTime(parseInt(e.target.value) || 0)}
                          min={100}
                          max={60000}
                          className="w-24"
                          disabled={disabled || isPlaying}
                        />
                        <span className="text-sm whitespace-nowrap">ms</span>
                        <Button 
                          variant="outline"
                          onClick={addDelayStep}
                          disabled={disabled || isPlaying}
                          className="flex-1"
                        >
                          <Clock className="h-4 w-4 mr-2" />
                          Add Delay
                        </Button>
                      </div>
                    </div>
                    
                    {presets.length > 0 && (
                      <div>
                        <div className="text-sm mb-2">Add from presets:</div>
                        <ScrollArea className="h-24">
                          <div className="flex flex-wrap gap-2">
                            {presets.map((preset) => (
                              <Badge 
                                key={preset.id} 
                                variant="outline"
                                className="cursor-pointer hover:bg-muted px-3 py-1.5"
                                onClick={() => addPresetStep(preset)}
                              >
                                <Plus className="h-3 w-3 mr-1" />
                                {preset.name}
                              </Badge>
                            ))}
                          </div>
                        </ScrollArea>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Sequence Steps */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <h4 className="text-sm font-medium">Sequence Steps</h4>
                  <Badge variant="outline">
                    {activeSequence.steps.length} steps
                  </Badge>
                </div>
                
                {activeSequence.steps.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground border rounded-md">
                    <p>No steps in this sequence yet.</p>
                    <p className="text-sm">Add positions or delays to build your sequence.</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[300px] border rounded-md">
                    <div className="p-2 space-y-2">
                      {activeSequence.steps.map((step, index) => (
                        <Card key={step.id} className={currentStepIndex === index ? "border-primary" : ""}>
                          <div className="flex items-center p-3">
                            <div className="flex-1">
                              {step.type === "position" ? (
                                <div className="flex items-center">
                                  <List className="h-4 w-4 mr-2 text-primary" />
                                  <span className="font-medium">
                                    {step.name || `Position ${index + 1}`}
                                  </span>
                                </div>
                              ) : (
                                <div className="flex items-center">
                                  <Clock className="h-4 w-4 mr-2 text-amber-500" />
                                  <span className="font-medium">
                                    Delay: {formatTime(step.delay || 0)}
                                  </span>
                                </div>
                              )}
                            </div>
                            
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => moveStepUp(index)}
                                disabled={index === 0 || isPlaying}
                              >
                                <ArrowUp className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => moveStepDown(index)}
                                disabled={index === activeSequence.steps.length - 1 || isPlaying}
                              >
                                <ArrowDown className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => {
                                  setEditingStepIndex(index)
                                  setIsEditingStep(true)
                                  if (step.type === "delay") {
                                    setNewDelayTime(step.delay || 1000)
                                  }
                                }}
                                disabled={isPlaying}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive"
                                onClick={() => deleteStep(index)}
                                disabled={isPlaying}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Create Sequence Dialog */}
      <Dialog open={isCreatingSequence} onOpenChange={setIsCreatingSequence}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Sequence</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label htmlFor="sequence-name" className="text-sm font-medium">
                Sequence Name
              </label>
              <Input
                id="sequence-name"
                value={newSequenceName}
                onChange={(e) => setNewSequenceName(e.target.value)}
                placeholder="Enter a name for this sequence"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="sequence-description" className="text-sm font-medium">
                Description (Optional)
              </label>
              <Textarea
                id="sequence-description"
                value={newSequenceDescription}
                onChange={(e) => setNewSequenceDescription(e.target.value)}
                placeholder="Add a description"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreatingSequence(false)}>
              Cancel
            </Button>
            <Button onClick={createSequence} disabled={!newSequenceName.trim()}>
              <Plus className="h-4 w-4 mr-2" />
              Create Sequence
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Sequence Dialog */}
      <Dialog open={!!editingSequence} onOpenChange={(open) => !open && setEditingSequence(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Sequence</DialogTitle>
          </DialogHeader>
          {editingSequence && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label htmlFor="edit-sequence-name" className="text-sm font-medium">
                  Sequence Name
                </label>
                <Input
                  id="edit-sequence-name"
                  value={editingSequence.name}
                  onChange={(e) => setEditingSequence({ ...editingSequence, name: e.target.value })}
                  placeholder="Enter a name for this sequence"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="edit-sequence-description" className="text-sm font-medium">
                  Description (Optional)
                </label>
                <Textarea
                  id="edit-sequence-description"
                  value={editingSequence.description || ""}
                  onChange={(e) => setEditingSequence({ ...editingSequence, description: e.target.value })}
                  placeholder="Add a description"
                  rows={3}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingSequence(null)}>
              Cancel
            </Button>
            <Button onClick={updateSequence} disabled={!editingSequence?.name.trim()}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Step Dialog */}
      <Dialog open={isEditingStep} onOpenChange={setIsEditingStep}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Step</DialogTitle>
          </DialogHeader>
          {activeSequence && editingStepIndex >= 0 && (
            <div className="space-y-4 py-4">
              {activeSequence.steps[editingStepIndex].type === "position" ? (
                <div className="space-y-2">
                  <label htmlFor="edit-step-name" className="text-sm font-medium">
                    Position Name
                  </label>
                  <Input
                    id="edit-step-name"
                    value={activeSequence.steps[editingStepIndex].name || ""}
                    onChange={(e) => {
                      const updatedStep = { 
                        ...activeSequence.steps[editingStepIndex],
                        name: e.target.value 
                      }
                      updateStep(editingStepIndex, updatedStep)
                    }}
                    placeholder="Enter a name for this position"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <label htmlFor="edit-delay-time" className="text-sm font-medium">
                    Delay Time (ms)
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="edit-delay-time"
                      type="number"
                      value={newDelayTime}
                      onChange={(e) => setNewDelayTime(parseInt(e.target.value) || 0)}
                      min={100}
                      max={60000}
                    />
                    <span className="text-sm whitespace-nowrap">
                      ({formatTime(newDelayTime)})
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditingStep(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => {
                if (activeSequence && editingStepIndex >= 0) {
                  if (activeSequence.steps[editingStepIndex].type === "delay") {
                    const updatedStep = { 
                      ...activeSequence.steps[editingStepIndex],
                      delay: newDelayTime 
                    }
                    updateStep(editingStepIndex, updatedStep)
                  }
                  setIsEditingStep(false)
                }
              }}
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!sequenceToDelete} onOpenChange={(open) => !open && setSequenceToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Sequence</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{sequenceToDelete?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteSequence} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
