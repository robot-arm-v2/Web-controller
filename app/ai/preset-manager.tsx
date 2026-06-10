"use client"

import { Dispatch, SetStateAction, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Save, Trash2, Play, Edit, Plus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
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

export interface Preset {
  id: string
  name: string
  positions: number[]
  timestamp: number
  description?: string
}

interface PresetManagerProps {
  currentPositions: number[]
  onLoadPreset: (positions: number[]) => void
  disabled?: boolean,
  presets: Preset[],
  setPresets: Dispatch<SetStateAction<Preset[]>>
}

export function PresetManager({ currentPositions, onLoadPreset, disabled = false, presets, setPresets  }: PresetManagerProps) {


  const [newPresetName, setNewPresetName] = useState("")
  const [newPresetDescription, setNewPresetDescription] = useState("")
  const [editingPreset, setEditingPreset] = useState<Preset | null>(null)
  const [presetToDelete, setPresetToDelete] = useState<Preset | null>(null)
  const [saveDialogOpen, setSaveDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)

  // Save presets to localStorage whenever they change
  const savePresetsToStorage = (updatedPresets: Preset[]) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("robotArmPresets", JSON.stringify(updatedPresets))
    }
  }

  // Save current position as a new preset
  const savePreset = () => {
    if (!newPresetName.trim()) return

    const newPreset: Preset = {
      id: Date.now().toString(),
      name: newPresetName,
      positions: [...currentPositions],
      timestamp: Date.now(),
      description: newPresetDescription || undefined,
    }

    const updatedPresets = [...presets, newPreset]
    setPresets(updatedPresets)
    savePresetsToStorage(updatedPresets)

    // Reset form
    setNewPresetName("")
    setNewPresetDescription("")
    setSaveDialogOpen(false)
  }

  // Update an existing preset
  const updatePreset = () => {
    if (!editingPreset || !editingPreset.name.trim()) return

    const updatedPresets = presets.map((preset) => (preset.id === editingPreset.id ? editingPreset : preset))

    setPresets(updatedPresets)
    savePresetsToStorage(updatedPresets)
    setEditingPreset(null)
    setEditDialogOpen(false)
  }

  // Delete a preset
  const deletePreset = () => {
    if (!presetToDelete) return

    const updatedPresets = presets.filter((preset) => preset.id !== presetToDelete.id)
    setPresets(updatedPresets)
    savePresetsToStorage(updatedPresets)
    setPresetToDelete(null)
  }

  // Load a preset
  const loadPreset = (preset: Preset) => {
    onLoadPreset(preset.positions)
  }

  // Format date for display
  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString()
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">Position Presets</h3>
        <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
          <DialogTrigger asChild>
            <Button disabled={disabled} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Save Current Position
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Save Position Preset</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label htmlFor="preset-name" className="text-sm font-medium">
                  Preset Name
                </label>
                <Input
                  id="preset-name"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Enter a name for this position"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="preset-description" className="text-sm font-medium">
                  Description (Optional)
                </label>
                <Input
                  id="preset-description"
                  value={newPresetDescription}
                  onChange={(e) => setNewPresetDescription(e.target.value)}
                  placeholder="Add a description"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Position Values</label>
                <div className="grid grid-cols-3 gap-2">
                  {currentPositions.map((pos, index) => (
                    <Badge key={index} variant="outline" className="px-2 py-1 text-xs">
                      Joint {index + 1}: {pos.toFixed(1)}°
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSaveDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={savePreset} disabled={!newPresetName.trim()}>
                <Save className="h-4 w-4 mr-2" />
                Save Preset
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {presets.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <p>No saved positions yet.</p>
          <p className="text-sm">Save your current arm position to create your first preset.</p>
        </div>
      ) : (
        <ScrollArea className="h-full">
          <div className="space-y-3">
            {presets.map((preset) => (
              <Card key={preset.id}>
                <CardHeader className="py-3 px-4">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-base">{preset.name}</CardTitle>
                    <div className="flex space-x-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => {
                          setEditingPreset(preset)
                          setEditDialogOpen(true)
                        }}
                      >
                        <Edit className="h-4 w-4" />
                        <span className="sr-only">Edit</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => setPresetToDelete(preset)}
                      >
                        <Trash2 className="h-4 w-4" />
                        <span className="sr-only">Delete</span>
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Saved on {formatDate(preset.timestamp)}</p>
                </CardHeader>
                <CardContent className="py-2 px-4">
                  {preset.description && <p className="text-sm text-muted-foreground mb-2">{preset.description}</p>}
                  <div className="grid grid-cols-3 gap-1">
                    {preset.positions.map((pos, index) => (
                      <Badge key={index} variant="secondary" className="px-2 py-1 text-xs">
                        J{index + 1}: {pos.toFixed(1)}°
                      </Badge>
                    ))}
                  </div>
                </CardContent>
                <CardFooter className="py-2 px-4">
                  <Button
                    variant="default"
                    size="sm"
                    className="w-full"
                    onClick={() => loadPreset(preset)}
                    disabled={disabled}
                  >
                    <Play className="h-4 w-4 mr-2" />
                    Load Position
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </ScrollArea>
      )}

      {/* Edit Preset Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Position Preset</DialogTitle>
          </DialogHeader>
          {editingPreset && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label htmlFor="edit-preset-name" className="text-sm font-medium">
                  Preset Name
                </label>
                <Input
                  id="edit-preset-name"
                  value={editingPreset.name}
                  onChange={(e) => setEditingPreset({ ...editingPreset, name: e.target.value })}
                  placeholder="Enter a name for this position"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="edit-preset-description" className="text-sm font-medium">
                  Description (Optional)
                </label>
                <Input
                  id="edit-preset-description"
                  value={editingPreset.description || ""}
                  onChange={(e) => setEditingPreset({ ...editingPreset, description: e.target.value })}
                  placeholder="Add a description"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Position Values</label>
                <div className="grid grid-cols-3 gap-2">
                  {editingPreset.positions.map((pos, index) => (
                    <Badge key={index} variant="outline" className="px-2 py-1 text-xs">
                      Joint {index + 1}: {pos.toFixed(1)}°
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={updatePreset} disabled={!editingPreset?.name.trim()}>
              Update Preset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!presetToDelete} onOpenChange={(open) => !open && setPresetToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Position Preset</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{presetToDelete?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deletePreset} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
