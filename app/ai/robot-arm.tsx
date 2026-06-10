"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Box, Cylinder, Sphere } from "@react-three/drei"
import type * as THREE from "three"

interface RobotArmProps {
  joints: number[],
  opacity: number;
}

export function RobotArm({ joints, opacity=1 }: RobotArmProps) {
  // Convert degrees to radians
  const radians = joints.map((deg) => (deg * Math.PI) / 180)

  // References for animation
  const baseRef = useRef<THREE.Group>(null)
  const shoulderRef = useRef<THREE.Group>(null)
  const elbowRef = useRef<THREE.Group>(null)
  const wristPitchRef = useRef<THREE.Group>(null)
  const wristRollRef = useRef<THREE.Group>(null)
  const gripperRef = useRef<THREE.Group>(null)

  // Animate the robot arm based on joint values
  useFrame(() => {
    if (baseRef.current) {
      baseRef.current.rotation.y = radians[0]
    }

    if (shoulderRef.current) {
      shoulderRef.current.rotation.z = radians[1]
    }

    if (elbowRef.current) {
      elbowRef.current.rotation.z = radians[2]
    }

    if (wristPitchRef.current) {
      wristPitchRef.current.rotation.z = radians[3]
    }

    if (wristRollRef.current) {
      wristRollRef.current.rotation.y = radians[4]
    }

    if (gripperRef.current) {
      // For gripper, we'll use the value to control the opening/closing
      // by moving the gripper parts
      const gripperOpening = Math.abs(radians[5]) / 10
      gripperRef.current.children[0].position.x = -0.1 - gripperOpening
      gripperRef.current.children[1].position.x = 0.1 + gripperOpening
    }
  })

  const materialProps = {
    metalness: 0.6,
    roughness: 0.3,
    transparent: opacity < 1,
    opacity: opacity,
  }

  return (
    <group>
      {/* Base */}
      <Cylinder args={[0.5, 0.5, 0.2, 32]} position={[0, 0.1, 0]}>
        <meshStandardMaterial color="#444444" {...materialProps}/>
      </Cylinder>

      {/* Rotating Base */}
      <group ref={baseRef} position={[0, 0.2, 0]}>
        <Cylinder args={[0.3, 0.3, 0.3, 32]}>
          <meshStandardMaterial color="#666666" {...materialProps}/>
        </Cylinder>

        {/* Shoulder Joint */}
        <group position={[0, 0.15, 0]}>
          <Sphere args={[0.2, 16, 16]}>
            <meshStandardMaterial color="#888888" {...materialProps}/>
          </Sphere>

          {/* Upper Arm */}
          <group ref={shoulderRef} position={[0, 0, 0]}>
            <Box args={[0.15, 1.2, 0.15]} position={[0, 0.6, 0]}>
              <meshStandardMaterial color="#3498db" {...materialProps}/>
            </Box>

            {/* Elbow Joint */}
            <group position={[0, 1.2, 0]}>
              <Sphere args={[0.15, 16, 16]}>
                <meshStandardMaterial color="#888888" {...materialProps}/>
              </Sphere>

              {/* Forearm */}
              <group ref={elbowRef} position={[0, 0, 0]}>
                <Box args={[0.12, 0.9, 0.12]} position={[0, 0.45, 0]}>
                  <meshStandardMaterial color="#2ecc71" {...materialProps}/>
                </Box>

                {/* Wrist Pitch Joint */}
                <group position={[0, 0.9, 0]}>
                  <Sphere args={[0.12, 16, 16]}>
                    <meshStandardMaterial color="#888888" {...materialProps}/>
                  </Sphere>

                  {/* Wrist */}
                  <group ref={wristPitchRef} position={[0, 0, 0]}>
                    <Box args={[0.1, 0.8, 0.1]} position={[0, 0.4, 0]}>
                      <meshStandardMaterial color="#e74c3c" {...materialProps}/>
                    </Box>

                    {/* Wrist Roll Joint */}
                    <group position={[0, 0.8, 0]}>
                      <Sphere args={[0.1, 16, 16]}>
                        <meshStandardMaterial color="#888888" {...materialProps}/>
                      </Sphere>

                      {/* End Effector */}
                      <group ref={wristRollRef} position={[0, 0, 0]}>
                        <Cylinder args={[0.08, 0.08, 0.2, 16]} position={[0, -0.04, 0]}>
                          <meshStandardMaterial color="#9b59b6" {...materialProps}/>
                        </Cylinder>

                        {/* Gripper */}
                        <group ref={gripperRef} position={[0, 0.1, 0]}>
                          {/* Left Gripper */}
                          <Box args={[0.05, 0.3, 0.1]} position={[0, 0.05, 0]}>
                            <meshStandardMaterial color="#f1c40f" {...materialProps}/>
                          </Box>

                          {/* Right Gripper */}
                          <Box args={[0.05, 0.3, 0.1]} position={[0, 0.05, 0]}>
                            <meshStandardMaterial color="#f1c40f" {...materialProps}/>
                          </Box>
                        </group>
                      </group>
                    </group>
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  )
}
