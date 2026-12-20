
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { Room, RoomEvent, Track } from "livekit-client";
import meetingService from "@/services/meetingService";

const DEFAULT_PERMISSIONS = {
  canUnmute: true,
  canEnableVideo: true,
  canShareScreen: true,
  canSendChat: true,
};

// One unique LiveKit identity per browser tab/device session.
const getDeviceId = () => {
  if (typeof window === "undefined") {
    return "server";
  }

  const storageKey = "meetflow-livekit-device-id";

  try {
    let deviceId = sessionStorage.getItem(storageKey);

    if (!deviceId) {
      deviceId =
        typeof crypto !== "undefined" &&
        typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      sessionStorage.setItem(storageKey, deviceId);
    }

    return deviceId;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
};

export default function useLiveKit(meetingId) {
  const roomRef = useRef(null);
  const mountedRef = useRef(false);
  const permissionsRef = useRef(DEFAULT_PERMISSIONS);

  const [room, setRoom] = useState(null);
  const [permissions, setPermissions] = useState(DEFAULT_PERMISSIONS);

  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);

  const [isMicEnabled, setIsMicEnabled] = useState(false);
  const [isCameraEnabled, setIsCameraEnabled] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  const [remoteParticipants, setRemoteParticipants] = useState([]);
  const [error, setError] = useState("");

  // Refresh remote participant references and track states.
  const updateParticipants = useCallback((activeRoom) => {
    if (!activeRoom) return;

    setRemoteParticipants(
      Array.from(activeRoom.remoteParticipants.values())
    );
  }, []);

  // Synchronize local participant states.
  const syncLocalTrackStates = useCallback((activeRoom) => {
    if (!activeRoom?.localParticipant) return;

    const localParticipant = activeRoom.localParticipant;

    setIsMicEnabled(Boolean(localParticipant.isMicrophoneEnabled));
    setIsCameraEnabled(Boolean(localParticipant.isCameraEnabled));
    setIsScreenSharing(Boolean(localParticipant.isScreenShareEnabled));
  }, []);

  // Synchronize permissions received from host.
  const syncPermissions = useCallback(async (nextPermissions = {}) => {
    const updated = {
      canUnmute: nextPermissions.canUnmute !== false,
      canEnableVideo: nextPermissions.canEnableVideo !== false,
      canShareScreen: nextPermissions.canShareScreen !== false,
      canSendChat: nextPermissions.canSendChat !== false,
    };

    permissionsRef.current = updated;
    setPermissions(updated);

    const activeRoom = roomRef.current;

    if (!activeRoom?.localParticipant) return;

    try {
      const localParticipant = activeRoom.localParticipant;

      if (
        !updated.canUnmute &&
        localParticipant.isMicrophoneEnabled
      ) {
        await localParticipant.setMicrophoneEnabled(false);
      }

      if (
        !updated.canEnableVideo &&
        localParticipant.isCameraEnabled
      ) {
        await localParticipant.setCameraEnabled(false);
      }

      if (
        !updated.canShareScreen &&
        localParticipant.isScreenShareEnabled
      ) {
        await localParticipant.setScreenShareEnabled(false);
      }

      syncLocalTrackStates(activeRoom);
      setError("");
    } catch (err) {
      console.error("Permission synchronization error:", err);
      setError("Unable to synchronize meeting permissions.");
    }
  }, [syncLocalTrackStates]);

  // Connect to LiveKit room.
  useEffect(() => {
    mountedRef.current = true;

    let cancelled = false;
    let activeRoom = null;

    const isActive = () => !cancelled && mountedRef.current;

    if (!meetingId) {
      setRoom(null);
      setRemoteParticipants([]);
      setIsConnected(false);
      setIsConnecting(false);
      setIsReconnecting(false);
      setIsMicEnabled(false);
      setIsCameraEnabled(false);
      setIsScreenSharing(false);
      setError("");

      return () => {
        cancelled = true;
      };
    }

    const connectToRoom = async () => {
      try {
        setIsConnecting(true);
        setIsConnected(false);
        setIsReconnecting(false);
        setError("");

        // Each tab gets its own LiveKit identity.
        const deviceId = getDeviceId();

        const response = await meetingService.getLiveKitToken(
          meetingId,
          deviceId
        );

        if (
          !response?.success ||
          !response?.token ||
          !response?.serverUrl
        ) {
          throw new Error(
            response?.message ||
              "Unable to get LiveKit access token."
          );
        }

        if (!isActive()) return;

        const nextPermissions = {
          canUnmute: response.permissions?.canUnmute !== false,
          canEnableVideo:
            response.permissions?.canEnableVideo !== false,
          canShareScreen:
            response.permissions?.canShareScreen !== false,
          canSendChat: response.permissions?.canSendChat !== false,
        };

        permissionsRef.current = nextPermissions;
        setPermissions(nextPermissions);

        activeRoom = new Room({
          adaptiveStream: true,
          dynacast: true,
          reconnectPolicy: {
            nextRetryDelayInMs: (context) => {
              if (context.retryCount > 8) return null;

              return Math.min(
                1000 * Math.pow(2, context.retryCount),
                10000
              );
            },
          },
        });

        roomRef.current = activeRoom;

        const refreshParticipants = () => {
          if (isActive()) {
            updateParticipants(activeRoom);
          }
        };

        const refreshLocalTracks = () => {
          if (isActive()) {
            syncLocalTrackStates(activeRoom);
          }
        };

        // Connection events.
        activeRoom.on(RoomEvent.Connected, () => {
          if (!isActive()) return;

          setIsConnected(true);
          setIsReconnecting(false);
          setError("");

          refreshParticipants();
          refreshLocalTracks();
        });

        activeRoom.on(RoomEvent.Reconnecting, () => {
          if (!isActive()) return;

          setIsConnected(false);
          setIsReconnecting(true);
        });

        activeRoom.on(RoomEvent.Reconnected, () => {
          if (!isActive()) return;

          setIsConnected(true);
          setIsReconnecting(false);
          setError("");

          refreshParticipants();
          refreshLocalTracks();
        });

        activeRoom.on(RoomEvent.Disconnected, () => {
          if (!isActive()) return;

          setIsConnected(false);
          setIsReconnecting(false);
          setRemoteParticipants([]);
          setIsMicEnabled(false);
          setIsCameraEnabled(false);
          setIsScreenSharing(false);
        });

        // Participant events.
        activeRoom.on(
          RoomEvent.ParticipantConnected,
          refreshParticipants
        );

        activeRoom.on(
          RoomEvent.ParticipantDisconnected,
          refreshParticipants
        );

        // Track events: remote and local.
        activeRoom.on(
          RoomEvent.TrackSubscribed,
          refreshParticipants
        );

        activeRoom.on(
          RoomEvent.TrackUnsubscribed,
          refreshParticipants
        );

        activeRoom.on(
          RoomEvent.TrackPublished,
          refreshParticipants
        );

        activeRoom.on(
          RoomEvent.TrackUnpublished,
          refreshParticipants
        );

        activeRoom.on(
          RoomEvent.TrackMuted,
          refreshParticipants
        );

        activeRoom.on(
          RoomEvent.TrackUnmuted,
          refreshParticipants
        );

        // Local track events.
        activeRoom.on(
          RoomEvent.LocalTrackPublished,
          (publication) => {
            if (!isActive()) return;

            if (publication.source === Track.Source.ScreenShare) {
              setIsScreenSharing(true);
            }

            refreshLocalTracks();
            refreshParticipants();
          }
        );

        activeRoom.on(
          RoomEvent.LocalTrackUnpublished,
          (publication) => {
            if (!isActive()) return;

            if (publication.source === Track.Source.ScreenShare) {
              setIsScreenSharing(false);
            }

            refreshLocalTracks();
            refreshParticipants();
          }
        );

        // Connect to LiveKit.
        await activeRoom.connect(
          response.serverUrl,
          response.token
        );

        if (!isActive()) {
          await activeRoom.disconnect();
          return;
        }

        roomRef.current = activeRoom;

        setRoom(activeRoom);
        setIsConnected(true);
        setIsReconnecting(false);

        updateParticipants(activeRoom);
        syncLocalTrackStates(activeRoom);

        // Enable microphone if permitted.
        if (nextPermissions.canUnmute) {
          try {
            await activeRoom.localParticipant.setMicrophoneEnabled(
              true
            );
          } catch (micError) {
            console.warn("Microphone permission error:", micError);
          }
        }

        // Enable camera if permitted.
        if (nextPermissions.canEnableVideo) {
          try {
            await activeRoom.localParticipant.setCameraEnabled(
              true
            );
          } catch (cameraError) {
            console.warn("Camera permission error:", cameraError);
          }
        }

        if (isActive()) {
          syncLocalTrackStates(activeRoom);
          updateParticipants(activeRoom);
        }
      } catch (err) {
        console.error("LiveKit connection error:", err);

        if (isActive()) {
          setError(
            err?.message || "Unable to connect to meeting."
          );

          setIsConnected(false);
          setIsReconnecting(false);
          setRoom(null);
        }

        if (activeRoom) {
          try {
            await activeRoom.disconnect();
          } catch (disconnectError) {
            console.warn(
              "LiveKit disconnect error:",
              disconnectError
            );
          }
        }

        if (roomRef.current === activeRoom) {
          roomRef.current = null;
        }
      } finally {
        if (isActive()) {
          setIsConnecting(false);
        }
      }
    };

    connectToRoom();

    return () => {
      cancelled = true;

      if (activeRoom) {
        activeRoom.removeAllListeners();

        activeRoom.disconnect().catch((err) => {
          console.warn("LiveKit cleanup error:", err);
        });
      }

      if (roomRef.current === activeRoom) {
        roomRef.current = null;
      }
    };
  }, [meetingId, updateParticipants, syncLocalTrackStates]);

  // Component cleanup.
  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Toggle microphone.
  const toggleMicrophone = useCallback(async () => {
    const activeRoom = roomRef.current;

    if (!activeRoom?.localParticipant) return;

    const nextState =
      !activeRoom.localParticipant.isMicrophoneEnabled;

    if (nextState && !permissionsRef.current.canUnmute) {
      setError(
        "The host has disabled your microphone permission."
      );
      return;
    }

    try {
      await activeRoom.localParticipant.setMicrophoneEnabled(
        nextState
      );

      syncLocalTrackStates(activeRoom);
      setError("");
    } catch (err) {
      console.error("Microphone error:", err);
      setError(err?.message || "Microphone operation failed.");
    }
  }, [syncLocalTrackStates]);

  // Toggle camera.
  const toggleCamera = useCallback(async () => {
    const activeRoom = roomRef.current;

    if (!activeRoom?.localParticipant) return;

    const nextState =
      !activeRoom.localParticipant.isCameraEnabled;

    if (nextState && !permissionsRef.current.canEnableVideo) {
      setError(
        "The host has disabled your camera permission."
      );
      return;
    }

    try {
      await activeRoom.localParticipant.setCameraEnabled(
        nextState
      );

      syncLocalTrackStates(activeRoom);
      setError("");
    } catch (err) {
      console.error("Camera error:", err);
      setError(err?.message || "Camera operation failed.");
    }
  }, [syncLocalTrackStates]);

  // Toggle screen sharing.
  const toggleScreenShare = useCallback(async () => {
    const activeRoom = roomRef.current;

    if (!activeRoom?.localParticipant) {
      setError("Meeting connection is not available.");
      return false;
    }

    const nextState =
      !activeRoom.localParticipant.isScreenShareEnabled;

    if (nextState && !permissionsRef.current.canShareScreen) {
      setError("The host has disabled screen sharing.");
      return false;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getDisplayMedia !== "function"
    ) {
      setError(
        "Screen sharing is not supported by this browser or device."
      );
      return false;
    }

    try {
      await activeRoom.localParticipant.setScreenShareEnabled(
        nextState,
        { audio: false }
      );

      syncLocalTrackStates(activeRoom);
      updateParticipants(activeRoom);
      setError("");

      return nextState;
    } catch (err) {
      console.error("Screen sharing error:", err);

      if (
        err?.name === "NotAllowedError" ||
        err?.name === "AbortError"
      ) {
        setError(
          "Screen sharing was cancelled or permission was denied."
        );
      } else if (err?.name === "NotSupportedError") {
        setError("This device does not support screen sharing.");
      } else {
        setError(
          err?.message || "Unable to start screen sharing."
        );
      }

      return false;
    }
  }, [syncLocalTrackStates, updateParticipants]);

  // Disconnect from room.
  const disconnectFromRoom = useCallback(async () => {
    const activeRoom = roomRef.current;

    if (activeRoom) {
      roomRef.current = null;

      try {
        await activeRoom.disconnect();
      } catch (err) {
        console.warn("LiveKit disconnect error:", err);
      }
    }

    setRoom(null);
    setIsConnected(false);
    setIsConnecting(false);
    setIsReconnecting(false);
    setRemoteParticipants([]);
    setIsMicEnabled(false);
    setIsCameraEnabled(false);
    setIsScreenSharing(false);
  }, []);

  return {
    room,
    localParticipant: room?.localParticipant || null,
    remoteParticipants,

    permissions,
    syncPermissions,

    isConnected,
    isConnecting,
    isReconnecting,

    isMicEnabled,
    isCameraEnabled,
    isScreenSharing,

    error,

    toggleMicrophone,
    toggleCamera,
    toggleScreenShare,
    disconnectFromRoom,
  };
}
