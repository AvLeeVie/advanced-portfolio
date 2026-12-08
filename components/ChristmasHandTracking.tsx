"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { HandLandmarker, HandLandmarkerResult } from "@mediapipe/tasks-vision";
import type { ChristmasShape } from "./christmasShapes";

const visionWasmUrl = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm";
const handModelUrl = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

const shapeLabels: Record<ChristmasShape, string> = {
  tree: "Christmas tree",
  sleigh: "Santa and reindeer",
  present: "Christmas present",
};

function getFingerCount(result: HandLandmarkerResult): number | null {
  const landmarks = result.landmarks[0];
  if (!landmarks) return null;

  const fingers = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ];

  return fingers.reduce((count, [tipIndex, jointIndex]) => {
    return landmarks[tipIndex].y < landmarks[jointIndex].y - 0.025 ? count + 1 : count;
  }, 0);
}

function shapeForFingerCount(count: number | null): ChristmasShape | null {
  if (count === 1) return "tree";
  if (count === 2) return "sleigh";
  if (count === 3) return "present";
  return null;
}

function describeError(error: unknown): string {
  if (error instanceof DOMException && error.name === "NotAllowedError") {
    return "Camera permission was denied. Allow camera access in your browser and try again.";
  }
  if (error instanceof DOMException && error.name === "NotFoundError") {
    return "No camera was found on this device.";
  }
  return error instanceof Error ? error.message : "Hand tracking could not start.";
}

export default function ChristmasHandTracking({
  onShapeChange,
}: {
  onShapeChange: (shape: ChristmasShape | null) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const frameRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentShape, setCurrentShape] = useState<ChristmasShape | null>(null);

  const releaseResources = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    landmarkerRef.current?.close();
    landmarkerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (videoRef.current) videoRef.current.srcObject = null;
    onShapeChange(null);
  }, [onShapeChange]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      releaseResources();
    };
  }, [releaseResources]);

  const startTracking = async () => {
    setError(null);
    setIsLoading(true);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera access requires a secure connection such as HTTPS or localhost.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) throw new Error("The camera preview could not be initialized.");
      video.srcObject = stream;
      await video.play();

      if (!mountedRef.current) {
        releaseResources();
        return;
      }

      const { FilesetResolver, HandLandmarker: HandLandmarkerFactory } = await import("@mediapipe/tasks-vision");
      const vision = await FilesetResolver.forVisionTasks(visionWasmUrl);
      const landmarker = await HandLandmarkerFactory.createFromOptions(vision, {
        baseOptions: { modelAssetPath: handModelUrl },
        runningMode: "VIDEO",
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });

      if (!mountedRef.current) {
        landmarker.close();
        releaseResources();
        return;
      }

      landmarkerRef.current = landmarker;
      setIsActive(true);
      setIsLoading(false);

      let candidateCount: number | null | undefined;
      let matchingFrames = 0;
      let lastShape: ChristmasShape | null = null;
      let lastDetectionTime = 0;

      const detect = (timestamp: number) => {
        if (!streamRef.current || streamRef.current !== stream) return;
        if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
          frameRef.current = requestAnimationFrame(detect);
          return;
        }

        if (timestamp - lastDetectionTime >= 90) {
          lastDetectionTime = timestamp;

          try {
            const result = landmarker.detectForVideo(video, timestamp);
            const fingerCount = result.landmarks.length ? getFingerCount(result) : null;
            if (fingerCount === candidateCount) {
              matchingFrames += 1;
            } else {
              candidateCount = fingerCount;
              matchingFrames = 1;
            }

            if (matchingFrames >= 4) {
              const nextShape = shapeForFingerCount(fingerCount);
              if (nextShape !== lastShape) {
                lastShape = nextShape;
                setCurrentShape(nextShape);
                onShapeChange(nextShape);
              }
            }
          } catch (detectionError) {
            releaseResources();
            setIsActive(false);
            setError(describeError(detectionError));
            return;
          }
        }

        frameRef.current = requestAnimationFrame(detect);
      };

      frameRef.current = requestAnimationFrame(detect);
    } catch (startError) {
      releaseResources();
      if (mountedRef.current) {
        setError(describeError(startError));
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  };

  const stopTracking = () => {
    releaseResources();
    setCurrentShape(null);
    setIsActive(false);
    setIsLoading(false);
    setError(null);
  };

  return (
    <div className="fixed bottom-4 left-4 z-[60] flex flex-col items-start gap-2">
      <video ref={videoRef} autoPlay muted playsInline className="hidden" />
      <button
        type="button"
        onClick={isActive ? stopTracking : startTracking}
        disabled={isLoading}
        className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
      >
        {isLoading ? "Starting camera…" : isActive ? "Stop camera" : "Enable camera"}
      </button>
      {error && (
        <p role="alert" className="max-w-[min(21rem,calc(100vw-2rem))] text-xs leading-5 text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      {currentShape && <span className="sr-only">Current shape: {shapeLabels[currentShape]}.</span>}
    </div>
  );
}
