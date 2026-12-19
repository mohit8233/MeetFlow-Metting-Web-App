"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  MessageSquare,
  Users,
  PhoneOff,
  Copy,
  Send,
  X,
  ShieldCheck,
  Hand,
  Loader2,
  AlertCircle,
  Reply,
  Pencil,
  Trash2,
  UserX,
  VolumeX,
  Settings2,
  Clock,
  Check,
  UserCheck,
  UserRoundX,
} from "lucide-react";

import useLiveKit from "@/hooks/useLiveKit";
import VideoTile from "@/components/meeting/VideoTile";
import meetingService from "@/services/meetingService";
import useAuthStore from "@/store/authStore";
import { getSocket } from "@/lib/socket";

const formatTime = (date) => {
  if (!date) return "";

  return new Date(date).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getId = (value) => {
  if (!value) return "";

  if (typeof value === "object") {
    return String(value._id || value.id || "");
  }

  return String(value);
};

export default function MeetingRoomPage() {
  const router = useRouter();
  const params = useParams();

  const meetingId = params.meetingId;
  const user = useAuthStore((state) => state.user);

  // --------------------------------------------------
  // MEETING STATE
  // --------------------------------------------------

  const [joinReady, setJoinReady] = useState(false);
  const [meeting, setMeeting] = useState(null);
  const [meetingLoading, setMeetingLoading] = useState(true);
  const [meetingError, setMeetingError] = useState("");

  // Waiting room
  const [isWaiting, setIsWaiting] = useState(false);
  const [waitingRejected, setWaitingRejected] = useState(false);
  const [waitingMessage, setWaitingMessage] = useState(
    "Please wait while the host lets you in."
  );

  const [waitingParticipants, setWaitingParticipants] = useState([]);
  const [waitingActionId, setWaitingActionId] = useState("");
  const [waitingActionError, setWaitingActionError] = useState("");

  const joinReadyRef = useRef(false);
  const admissionInProgressRef = useRef(false);
  const meetingEndedRef = useRef(false);

  // --------------------------------------------------
  // LIVEKIT
  // --------------------------------------------------

  const {
    room,
    localParticipant,
    remoteParticipants,
    isConnected,
    isConnecting,
    isMicEnabled,
    isCameraEnabled,
    isScreenSharing,
    error: liveKitError,
    toggleMicrophone,
    toggleCamera,
    toggleScreenShare,
    disconnectFromRoom,
    syncPermissions,
  } = useLiveKit(joinReady ? meetingId : null);

  // --------------------------------------------------
  // OTHER STATES
  // --------------------------------------------------

  const [activePanel, setActivePanel] = useState("");
  const [handRaised, setHandRaised] = useState(false);

  const [participantRecords, setParticipantRecords] = useState([]);
  const [participantActionId, setParticipantActionId] = useState("");
  const [permissionPanelId, setPermissionPanelId] = useState("");
  const [participantActionError, setParticipantActionError] = useState("");

  // Chat
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editContent, setEditContent] = useState("");

  const [typingUsers, setTypingUsers] = useState([]);

  const [messagePage, setMessagePage] = useState(1);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);

  const [leaving, setLeaving] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);

  // Screen share
  const [screenShareLoading, setScreenShareLoading] = useState(false);
  const [screenShareError, setScreenShareError] = useState("");

  const actionStartedRef = useRef(false);
  const typingTimeoutRef = useRef(null);
  const chatEndRef = useRef(null);
  const messageListRef = useRef(null);

  // --------------------------------------------------
  // USER / PARTICIPANT DETAILS
  // --------------------------------------------------

  const currentUserId = getId(user);
  const hostId = getId(meeting?.host);

  const myParticipantRecord = participantRecords.find(
    (item) => getId(item.user) === currentUserId
  );

  const isHost = Boolean(
    (currentUserId && hostId && currentUserId === hostId) ||
    ["host", "co-host"].includes(myParticipantRecord?.role)
  );

  const myPermissions = {
    canUnmute: myParticipantRecord?.permissions?.canUnmute !== false,
    canEnableVideo:
      myParticipantRecord?.permissions?.canEnableVideo !== false,
    canShareScreen:
      myParticipantRecord?.permissions?.canShareScreen !== false,
    canSendChat:
      myParticipantRecord?.permissions?.canSendChat !== false,
  };

  const chatDisabled =
    meeting?.settings?.allowChat === false ||
    !myPermissions.canSendChat;

  // --------------------------------------------------
  // LOAD APPROVED MEETING DATA
  // --------------------------------------------------

  const loadApprovedMeeting = async () => {
    const [
      meetingResponse,
      chatResponse,
      participantsResponse,
    ] = await Promise.all([
      meetingService.getMeeting(meetingId),
      meetingService.getMessages(meetingId, 1, 50),
      meetingService.getParticipants(meetingId),
    ]);

    const records = participantsResponse.participants || [];

    setMeeting(meetingResponse.meeting);
    setParticipantRecords(records);

    const ownParticipant = records.find(
      (item) => getId(item.user) === currentUserId
    );

    setHandRaised(Boolean(ownParticipant?.isHandRaised));

    if (ownParticipant?.permissions) {
      await syncPermissions(ownParticipant.permissions);
    }

    setMessages(chatResponse.messages || []);
    setMessagePage(chatResponse.pagination?.page || 1);
    setHasMoreMessages(
      chatResponse.pagination?.hasMore || false
    );

    setIsWaiting(false);
    setWaitingRejected(false);

    joinReadyRef.current = true;
    setJoinReady(true);

    // Join meeting Socket.IO room only after approval.
    const socket = getSocket();

    if (socket?.connected) {
      socket.emit("meeting:join", { meetingId });
    }
  };

  // --------------------------------------------------
  // INITIAL JOIN
  // --------------------------------------------------

  useEffect(() => {
    if (!meetingId) return;

    let cancelled = false;

    const loadMeeting = async () => {
      try {
        setMeetingLoading(true);
        setMeetingError("");
        setJoinReady(false);
        joinReadyRef.current = false;

        setIsWaiting(false);
        setWaitingRejected(false);
        setWaitingParticipants([]);

        setMessages([]);
        setParticipantRecords([]);
        setMessagePage(1);
        setHasMoreMessages(false);

        admissionInProgressRef.current = false;
        actionStartedRef.current = false;
        meetingEndedRef.current = false;

        const joinResponse =
          await meetingService.joinMeetingById(meetingId);

        if (cancelled) return;

        // Waiting room response
        if (
          joinResponse?.waitingRoom ||
          joinResponse?.status === "waiting"
        ) {
          setMeeting(joinResponse.meeting || null);

          setIsWaiting(true);
          setWaitingRejected(false);

          setWaitingMessage(
            joinResponse.message ||
              "Please wait while the host lets you in."
          );

          return;
        }

        // Normal approved join
        await loadApprovedMeeting();
      } catch (error) {
        if (!cancelled) {
          const responseData = error.response?.data;

          // A participant may receive a waiting response
          // with a non-standard HTTP status from the server.
          if (
            responseData?.waitingRoom ||
            responseData?.status === "waiting"
          ) {
            setMeeting(responseData.meeting || null);
            setIsWaiting(true);
            setWaitingMessage(
              responseData.message ||
                "Please wait while the host lets you in."
            );
          } else {
            setMeetingError(
              responseData?.message ||
                error.message ||
                "Unable to join meeting."
            );
          }
        }
      } finally {
        if (!cancelled) {
          setMeetingLoading(false);
        }
      }
    };

    loadMeeting();

    return () => {
      cancelled = true;
    };
  }, [meetingId, currentUserId]);

  // --------------------------------------------------
  // WAITING ROOM: FETCH WAITING PARTICIPANTS
  // --------------------------------------------------

  const refreshWaitingParticipants = async () => {
    if (!meetingId) return;

    try {
      const response =
        await meetingService.getWaitingParticipants(meetingId);

      const list =
        response.waitingParticipants ||
        response.participants ||
        [];

      setWaitingParticipants(list);
    } catch (error) {
      console.error(
        "Unable to load waiting participants:",
        error
      );
    }
  };

  // Host fetches waiting participants when the meeting is ready.
  useEffect(() => {
    if (!joinReady || !isHost) return;

    refreshWaitingParticipants();
  }, [joinReady, isHost, meetingId]);

  // --------------------------------------------------
  // SOCKET.IO
  // --------------------------------------------------

  useEffect(() => {
    if (!meetingId) return;

    let socket;
    let mounted = true;

    // ------------------------------
    // CHAT EVENTS
    // ------------------------------

    const handleIncomingMessage = (payload) => {
      const incoming =
        payload?.message ||
        payload?.reply ||
        payload;

      if (!incoming?._id || !mounted) return;

      setMessages((previous) => {
        const exists = previous.some(
          (item) => String(item._id) === String(incoming._id)
        );

        if (exists) return previous;

        return [...previous, incoming];
      });
    };

    const handleEditedMessage = (updatedMessage) => {
      if (!mounted || !updatedMessage?._id) return;

      setMessages((previous) =>
        previous.map((item) =>
          String(item._id) === String(updatedMessage._id)
            ? updatedMessage
            : item
        )
      );
    };

    const handleDeletedMessage = (payload) => {
      if (!mounted || !payload?._id) return;

      setMessages((previous) =>
        previous.map((item) =>
          String(item._id) === String(payload._id)
            ? {
                ...item,
                content: "",
                isDeleted: true,
                deletedAt: payload.deletedAt,
              }
            : item
        )
      );
    };

    const handleUserTyping = (payload) => {
      if (!mounted || !payload?.userId) return;

      if (String(payload.userId) === currentUserId) return;

      setTypingUsers((previous) => {
        const exists = previous.some(
          (item) => String(item.userId) === String(payload.userId)
        );

        if (payload.isTyping && !exists) {
          return [...previous, payload];
        }

        if (!payload.isTyping) {
          return previous.filter(
            (item) =>
              String(item.userId) !== String(payload.userId)
          );
        }

        return previous;
      });
    };

    // ------------------------------
    // PARTICIPANT EVENTS
    // ------------------------------

    const upsertParticipantRecord = (participant) => {
      if (!participant?._id) return;

      setParticipantRecords((previous) => {
        const exists = previous.some(
          (item) => String(item._id) === String(participant._id)
        );

        return exists
          ? previous.map((item) =>
              String(item._id) === String(participant._id)
                ? { ...item, ...participant }
                : item
            )
          : [...previous, participant];
      });

      if (getId(participant.user) === currentUserId) {
        setHandRaised(Boolean(participant.isHandRaised));
      }
    };

    const handleParticipantStatus = (payload) => {
      if (
        !mounted ||
        String(payload?.meetingId) !== String(meetingId)
      ) {
        return;
      }

      upsertParticipantRecord(payload.participant);
    };

    const handleParticipantPermissions = (payload) => {
      if (!mounted) return;

      if (
        payload?.meetingId &&
        String(payload.meetingId) !== String(meetingId)
      ) {
        return;
      }

      const updatedParticipant = payload?.participant;

      const updatedPermissions =
        payload?.permissions ||
        updatedParticipant?.permissions ||
        payload?.updatedPermissions;

      const targetUserId =
        getId(updatedParticipant?.user) ||
        getId(payload?.userId) ||
        getId(payload?.participantUserId);

      const targetParticipantId =
        getId(updatedParticipant) ||
        getId(payload?.participantId);

      if (updatedParticipant?._id) {
        upsertParticipantRecord({
          ...updatedParticipant,
          permissions:
            updatedPermissions ||
            updatedParticipant.permissions,
        });
      } else if (updatedPermissions) {
        setParticipantRecords((previous) =>
          previous.map((item) => {
            const matches =
              (targetParticipantId &&
                String(item._id) === targetParticipantId) ||
              (targetUserId &&
                getId(item.user) === targetUserId);

            return matches
              ? {
                  ...item,
                  permissions: {
                    ...item.permissions,
                    ...updatedPermissions,
                  },
                }
              : item;
          })
        );
      }

      if (
        updatedPermissions &&
        targetUserId === currentUserId
      ) {
        syncPermissions(updatedPermissions);
      }
    };

    const handleParticipantLeft = (payload) => {
      if (!mounted) return;

      setParticipantRecords((previous) =>
        previous.filter(
          (item) => getId(item.user) !== String(payload?.userId)
        )
      );
    };

    const handleParticipantRemoved = async (payload) => {
      if (
        !mounted ||
        String(payload?.meetingId) !== String(meetingId)
      ) {
        return;
      }

      setParticipantRecords((previous) =>
        previous.filter(
          (item) =>
            String(item._id) !== String(payload.participantId) &&
            getId(item.user) !== String(payload.userId)
        )
      );

      if (String(payload.userId) === currentUserId) {
        if (actionStartedRef.current) return;

        actionStartedRef.current = true;

        await disconnectFromRoom();

        router.replace("/dashboard");
      }
    };

    const handleParticipantMuted = (payload) => {
      if (
        !mounted ||
        String(payload?.meetingId) !== String(meetingId)
      ) {
        return;
      }

      setParticipantRecords((previous) =>
        previous.map((item) =>
          String(item._id) === String(payload.participantId)
            ? { ...item, isMuted: true }
            : item
        )
      );
    };

    // ------------------------------
    // WAITING ROOM EVENTS
    // ------------------------------

    const handleWaitingParticipant = (payload) => {
      if (!mounted || !isHost) return;

      if (
        payload?.meetingId &&
        String(payload.meetingId) !== String(meetingId)
      ) {
        return;
      }

      const participant =
        payload?.participant ||
        payload?.waitingParticipant;

      if (participant?._id) {
        setWaitingParticipants((previous) => {
          const exists = previous.some(
            (item) => String(item._id) === String(participant._id)
          );

          return exists
            ? previous.map((item) =>
                String(item._id) === String(participant._id)
                  ? { ...item, ...participant }
                  : item
              )
            : [...previous, participant];
        });
      } else {
        refreshWaitingParticipants();
      }
    };

    const handleWaitingRoomUpdated = (payload) => {
      if (!mounted || !isHost) return;

      if (
        payload?.meetingId &&
        String(payload.meetingId) !== String(meetingId)
      ) {
        return;
      }

      refreshWaitingParticipants();
    };

    // Participant gets admitted through personal Socket.IO room.
    const handleParticipantAdmitted = async (payload) => {
      if (!mounted || !isWaiting) return;

      if (
        payload?.meetingId &&
        String(payload.meetingId) !== String(meetingId)
      ) {
        return;
      }

      if (admissionInProgressRef.current) return;

      admissionInProgressRef.current = true;

      try {
        setWaitingMessage("You've been admitted. Joining meeting...");

        // Confirm the participant's approved status with backend.
        const joinResponse =
          await meetingService.joinMeetingById(meetingId);

        if (!mounted) return;

        if (joinResponse?.waitingRoom) {
          admissionInProgressRef.current = false;
          setWaitingMessage(
            "Your request is still waiting for host approval."
          );
          return;
        }

        await loadApprovedMeeting();
      } catch (error) {
        console.error("Meeting admission error:", error);

        if (mounted) {
          admissionInProgressRef.current = false;

          setMeetingError(
            error.response?.data?.message ||
              "Unable to enter the meeting. Please try again."
          );

          setIsWaiting(false);
        }
      }
    };

    const handleParticipantRejected = (payload) => {
      if (!mounted) return;

      if (
        payload?.meetingId &&
        String(payload.meetingId) !== String(meetingId)
      ) {
        return;
      }

      if (isHost) {
        refreshWaitingParticipants();
      }

      // The rejection event is sent to the participant's personal room.
      if (!isHost) {
        setIsWaiting(false);
        setWaitingRejected(true);
        setWaitingMessage(
          payload?.message ||
            "The host has declined your request to join this meeting."
        );
      }
    };

    // ------------------------------
    // MEETING EVENTS
    // ------------------------------

    const handleConnect = () => {
      if (!mounted) return;

      setSocketConnected(true);

      // Never join the meeting Socket.IO room before approval.
      if (joinReadyRef.current) {
        socket.emit("meeting:join", { meetingId });
      }
    };

    const handleDisconnect = () => {
      if (!mounted) return;

      setSocketConnected(false);
      setTypingUsers([]);
    };

    const handleMeetingEnded = async (payload) => {
      if (
        payload?.meetingId &&
        String(payload.meetingId) !== String(meetingId)
      ) {
        return;
      }

      if (meetingEndedRef.current) return;

      meetingEndedRef.current = true;
      actionStartedRef.current = true;

      await disconnectFromRoom();

      if (mounted) {
        router.replace("/dashboard");
      }
    };

    // ------------------------------
    // REGISTER EVENTS
    // ------------------------------

    try {
      socket = getSocket();

      socket.on("connect", handleConnect);
      socket.on("disconnect", handleDisconnect);

      socket.on("chat:new-message", handleIncomingMessage);
      socket.on("message:edited", handleEditedMessage);
      socket.on("message:deleted", handleDeletedMessage);
      socket.on("chat:user-typing", handleUserTyping);

      socket.on("meeting:ended", handleMeetingEnded);

      socket.on(
        "participant:status-updated",
        handleParticipantStatus
      );

      socket.on(
        "participant:permissions-updated",
        handleParticipantPermissions
      );

      socket.on(
        "participant:muted-by-host",
        handleParticipantMuted
      );

      socket.on("participant:left", handleParticipantLeft);
      socket.on("participant:removed", handleParticipantRemoved);

      // Waiting room
      socket.on("participant:waiting", handleWaitingParticipant);
      socket.on("waiting-room:updated", handleWaitingRoomUpdated);
      socket.on("participant:admitted", handleParticipantAdmitted);
      socket.on("participant:rejected", handleParticipantRejected);

      if (socket.connected) {
        handleConnect();
      } else {
        socket.connect();
      }
    } catch (error) {
      console.error("Socket connection error:", error);
      setSocketConnected(false);
    }

    // ------------------------------
    // CLEANUP
    // ------------------------------

    return () => {
      mounted = false;

      clearTimeout(typingTimeoutRef.current);

      if (socket) {
        if (socket.connected) {
          socket.emit("chat:typing", {
            meetingId,
            isTyping: false,
          });

          // Only leave the meeting room if actually approved.
          if (joinReadyRef.current) {
            socket.emit("meeting:leave", { meetingId });
          }
        }

        socket.off("connect", handleConnect);
        socket.off("disconnect", handleDisconnect);

        socket.off("chat:new-message", handleIncomingMessage);
        socket.off("message:edited", handleEditedMessage);
        socket.off("message:deleted", handleDeletedMessage);
        socket.off("chat:user-typing", handleUserTyping);

        socket.off("meeting:ended", handleMeetingEnded);

        socket.off(
          "participant:status-updated",
          handleParticipantStatus
        );

        socket.off(
          "participant:permissions-updated",
          handleParticipantPermissions
        );

        socket.off(
          "participant:muted-by-host",
          handleParticipantMuted
        );

        socket.off("participant:left", handleParticipantLeft);
        socket.off("participant:removed", handleParticipantRemoved);

        socket.off(
          "participant:waiting",
          handleWaitingParticipant
        );

        socket.off(
          "waiting-room:updated",
          handleWaitingRoomUpdated
        );

        socket.off(
          "participant:admitted",
          handleParticipantAdmitted
        );

        socket.off(
          "participant:rejected",
          handleParticipantRejected
        );
      }

      joinReadyRef.current = false;
    };
  }, [
    meetingId,
    currentUserId,
    isHost,
    isWaiting,
    disconnectFromRoom,
    router,
    syncPermissions,
  ]);

  // --------------------------------------------------
  // HOST: ADMIT PARTICIPANT
  // --------------------------------------------------

  const handleAdmitParticipant = async (participantRecord) => {
    if (
      !isHost ||
      !participantRecord?._id ||
      waitingActionId
    ) {
      return;
    }

    try {
      setWaitingActionError("");
      setWaitingActionId(String(participantRecord._id));

      await meetingService.admitParticipant(
        meetingId,
        participantRecord._id
      );

      setWaitingParticipants((previous) =>
        previous.filter(
          (item) =>
            String(item._id) !== String(participantRecord._id)
        )
      );
    } catch (error) {
      setWaitingActionError(
        error.response?.data?.message ||
          "Unable to admit participant."
      );
    } finally {
      setWaitingActionId("");
    }
  };

  // --------------------------------------------------
  // HOST: REJECT PARTICIPANT
  // --------------------------------------------------

  const handleRejectParticipant = async (participantRecord) => {
    if (
      !isHost ||
      !participantRecord?._id ||
      waitingActionId
    ) {
      return;
    }

    try {
      setWaitingActionError("");
      setWaitingActionId(String(participantRecord._id));

      await meetingService.rejectParticipant(
        meetingId,
        participantRecord._id
      );

      setWaitingParticipants((previous) =>
        previous.filter(
          (item) =>
            String(item._id) !== String(participantRecord._id)
        )
      );
    } catch (error) {
      setWaitingActionError(
        error.response?.data?.message ||
          "Unable to reject participant."
      );
    } finally {
      setWaitingActionId("");
    }
  };

  // --------------------------------------------------
  // SCROLL CHAT
  // --------------------------------------------------

  useEffect(() => {
    if (activePanel === "chat") {
      chatEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }
  }, [messages.length, activePanel]);

  // --------------------------------------------------
  // MEETING DETAILS
  // --------------------------------------------------

  const meetingCode = meeting?.meetingCode || meetingId;

  const participants = useMemo(() => {
    const local = localParticipant
      ? [{ participant: localParticipant, isLocal: true }]
      : [];

    const remote = remoteParticipants.map((participant) => ({
      participant,
      isLocal: false,
    }));

    return [...local, ...remote];
  }, [localParticipant, remoteParticipants]);

  // --------------------------------------------------
  // SCREEN SHARE
  // --------------------------------------------------

  const handleScreenShare = async () => {
    if (
      !room ||
      !isConnected ||
      screenShareLoading ||
      !myPermissions.canShareScreen
    ) {
      return;
    }

    setScreenShareLoading(true);
    setScreenShareError("");

    try {
      const result = await toggleScreenShare();

      if (result === false) {
        setScreenShareError(
          "Screen sharing is unavailable or was cancelled on this device."
        );
      }
    } catch (error) {
      setScreenShareError(
        error?.message ||
          "Unable to start screen sharing."
      );
    } finally {
      setScreenShareLoading(false);
    }
  };

  // --------------------------------------------------
  // CHAT TYPING
  // --------------------------------------------------

  const stopTyping = () => {
    clearTimeout(typingTimeoutRef.current);

    const socket = getSocket();

    if (socket?.connected && joinReadyRef.current) {
      socket.emit("chat:typing", {
        meetingId,
        isTyping: false,
      });
    }
  };

  const handleChatTyping = (value) => {
    setMessage(value);

    const socket = getSocket();

    if (!socket?.connected) return;

    socket.emit("chat:typing", {
      meetingId,
      isTyping: Boolean(value.trim()),
    });

    clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(() => {
      stopTyping();
    }, 1200);
  };

  // --------------------------------------------------
  // SEND / REPLY / EDIT CHAT
  // --------------------------------------------------

  const submitChatAction = async (event) => {
    event.preventDefault();

    if (sendingMessage || chatDisabled) return;

    const content = (
      editingMessageId ? editContent : message
    ).trim();

    if (!content) return;

    try {
      setSendingMessage(true);

      if (editingMessageId) {
        await meetingService.editMessage(
          meetingId,
          editingMessageId,
          content
        );

        setEditingMessageId(null);
        setEditContent("");
      } else if (replyingTo) {
        await meetingService.replyToMessage(
          meetingId,
          replyingTo._id,
          content
        );

        setMessage("");
        setReplyingTo(null);
        stopTyping();
      } else {
        const response = await meetingService.sendMessage(
          meetingId,
          content
        );

        const sentMessage = response.message;

        if (sentMessage) {
          setMessages((previous) => {
            const exists = previous.some(
              (item) => String(item._id) === String(sentMessage._id)
            );

            return exists
              ? previous
              : [...previous, sentMessage];
          });
        }

        setMessage("");
        stopTyping();
      }
    } catch (error) {
      alert(
        error.response?.data?.message ||
          "Unable to send message."
      );
    } finally {
      setSendingMessage(false);
    }
  };

  const handleReply = (msg) => {
    if (msg.isDeleted) return;

    setReplyingTo(msg);
    setEditingMessageId(null);
    setEditContent("");
  };

  const handleEdit = (msg) => {
    if (
      msg.isDeleted ||
      getId(msg.sender) !== currentUserId
    ) {
      return;
    }

    setEditingMessageId(msg._id);
    setEditContent(msg.content || "");
    setReplyingTo(null);
  };

  const cancelChatAction = () => {
    setReplyingTo(null);
    setEditingMessageId(null);
    setEditContent("");
  };

  const handleDeleteMessage = async (msg) => {
    if (
      msg.isDeleted ||
      getId(msg.sender) !== currentUserId
    ) {
      return;
    }

    if (!window.confirm("Delete this message?")) return;

    try {
      await meetingService.deleteMessage(
        meetingId,
        msg._id
      );
    } catch (error) {
      alert(
        error.response?.data?.message ||
          "Unable to delete message."
      );
    }
  };

  // --------------------------------------------------
  // LOAD OLDER MESSAGES
  // --------------------------------------------------

  const loadOlderMessages = async () => {
    if (loadingOlderMessages || !hasMoreMessages) return;

    const container = messageListRef.current;

    const oldHeight = container?.scrollHeight || 0;
    const oldTop = container?.scrollTop || 0;

    try {
      setLoadingOlderMessages(true);

      const nextPage = messagePage + 1;

      const response = await meetingService.getMessages(
        meetingId,
        nextPage,
        50
      );

      const olderMessages = response.messages || [];

      setMessages((previous) => {
        const existingIds = new Set(
          previous.map((item) => String(item._id))
        );

        const uniqueOlder = olderMessages.filter(
          (item) => !existingIds.has(String(item._id))
        );

        return [...uniqueOlder, ...previous];
      });

      setMessagePage(response.pagination?.page || nextPage);

      setHasMoreMessages(
        response.pagination?.hasMore || false
      );

      requestAnimationFrame(() => {
        if (container) {
          container.scrollTop =
            container.scrollHeight - oldHeight + oldTop;
        }
      });
    } catch (error) {
      alert(
        error.response?.data?.message ||
          "Unable to load older messages."
      );
    } finally {
      setLoadingOlderMessages(false);
    }
  };

  // --------------------------------------------------
  // RAISE HAND
  // --------------------------------------------------

  const toggleHand = async () => {
    try {
      const nextState = !handRaised;

      await meetingService.updateParticipantStatus(
        meetingId,
        { isHandRaised: nextState }
      );

      setHandRaised(nextState);
    } catch (error) {
      alert(
        error.response?.data?.message ||
          "Unable to update hand status."
      );
    }
  };

  // --------------------------------------------------
  // HOST: MUTE PARTICIPANT
  // --------------------------------------------------

  const handleMuteParticipant = async (participantRecord) => {
    if (
      !isHost ||
      !participantRecord?._id ||
      participantActionId
    ) {
      return;
    }

    try {
      setParticipantActionError("");
      setParticipantActionId(String(participantRecord._id));

      await meetingService.muteParticipant(
        meetingId,
        participantRecord._id
      );

      setParticipantRecords((previous) =>
        previous.map((item) =>
          String(item._id) === String(participantRecord._id)
            ? { ...item, isMuted: true }
            : item
        )
      );
    } catch (error) {
      setParticipantActionError(
        error.response?.data?.message ||
          "Unable to mute participant."
      );
    } finally {
      setParticipantActionId("");
    }
  };

  // --------------------------------------------------
  // HOST: REMOVE PARTICIPANT
  // --------------------------------------------------

  const handleRemoveParticipant = async (participantRecord) => {
    if (
      !isHost ||
      !participantRecord?._id ||
      participantActionId
    ) {
      return;
    }

    const participantName =
      participantRecord.user?.name || "this participant";

    if (
      !window.confirm(
        `Remove ${participantName} from this meeting?`
      )
    ) {
      return;
    }

    try {
      setParticipantActionError("");
      setParticipantActionId(String(participantRecord._id));

      await meetingService.removeParticipant(
        meetingId,
        participantRecord._id
      );

      setParticipantRecords((previous) =>
        previous.filter(
          (item) => String(item._id) !== String(participantRecord._id)
        )
      );
    } catch (error) {
      setParticipantActionError(
        error.response?.data?.message ||
          "Unable to remove participant."
      );
    } finally {
      setParticipantActionId("");
    }
  };

  // --------------------------------------------------
  // HOST: UPDATE PERMISSIONS
  // --------------------------------------------------

  const handlePermissionChange = async (
    participantRecord,
    permission,
    value
  ) => {
    if (!isHost || !participantRecord?._id) return;

    try {
      setParticipantActionError("");
      setParticipantActionId(String(participantRecord._id));

      const response =
        await meetingService.updateParticipantPermissions(
          meetingId,
          participantRecord._id,
          { [permission]: value }
        );

      if (response.participant) {
        setParticipantRecords((previous) =>
          previous.map((item) =>
            String(item._id) === String(participantRecord._id)
              ? response.participant
              : item
          )
        );

        if (
          getId(response.participant.user) === currentUserId &&
          response.participant.permissions
        ) {
          syncPermissions(response.participant.permissions);
        }
      }
    } catch (error) {
      setParticipantActionError(
        error.response?.data?.message ||
          "Unable to update participant permission."
      );
    } finally {
      setParticipantActionId("");
    }
  };

  // --------------------------------------------------
  // END / LEAVE MEETING
  // --------------------------------------------------

  const handleMeetingAction = async () => {
    if (leaving || actionStartedRef.current) return;

    const confirmed = window.confirm(
      isHost
        ? "End this meeting for everyone?"
        : "Are you sure you want to leave this meeting?"
    );

    if (!confirmed) return;

    actionStartedRef.current = true;
    setLeaving(true);

    try {
      if (isScreenSharing && room) {
        try {
          await room.localParticipant.setScreenShareEnabled(false);
        } catch (error) {
          console.warn(
            "Could not stop screen sharing:",
            error
          );
        }
      }

      if (isHost) {
        await meetingService.endMeeting(meetingId);
      } else {
        await meetingService.leaveMeeting(meetingId);
      }

      const socket = getSocket();

      if (socket?.connected && joinReadyRef.current) {
        socket.emit("meeting:leave", { meetingId });
      }

      stopTyping();

      await disconnectFromRoom();

      joinReadyRef.current = false;

      router.replace("/dashboard");
    } catch (error) {
      actionStartedRef.current = false;
      setLeaving(false);

      alert(
        error.response?.data?.message ||
          error.message ||
          "Unable to complete meeting action."
      );
    }
  };

  // --------------------------------------------------
  // COPY MEETING CODE
  // --------------------------------------------------

  const copyMeetingId = async () => {
    try {
      await navigator.clipboard.writeText(meetingCode);
      alert("Meeting code copied!");
    } catch {
      alert("Unable to copy meeting code.");
    }
  };

  // --------------------------------------------------
  // WAITING SCREEN
  // --------------------------------------------------

  if (meetingLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090D18] text-white">
        <div className="text-center">
          <Loader2
            size={38}
            className="mx-auto animate-spin text-[#8FAFE0]"
          />

          <p className="mt-4 text-sm text-gray-300">
            Preparing your meeting...
          </p>
        </div>
      </div>
    );
  }

  if (isWaiting && !waitingRejected) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090D18] px-5 text-white">
        <div className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-[#315A9B]/20 blur-[100px]" />

        <div className="pointer-events-none absolute -bottom-32 -right-32 h-80 w-80 rounded-full bg-[#142B55]/40 blur-[100px]" />

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="relative w-full max-w-md rounded-3xl border border-white/10 bg-[#151C2C]/90 p-8 text-center shadow-2xl backdrop-blur-xl"
        >
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-[#8FAFE0]/20 bg-[#315A9B]/15">
            <Clock
              size={36}
              className="animate-pulse text-[#8FAFE0]"
            />
          </div>

          <h1 className="mt-7 text-2xl font-bold">
            Asking to join...
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-400">
            {waitingMessage}
          </p>

          <div className="mt-7 rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <div className="flex items-center justify-center gap-2 text-sm text-gray-300">
              <ShieldCheck
                size={17}
                className="text-[#8FAFE0]"
              />
              Waiting for host approval
            </div>

            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-[#527DBA]"
                animate={{ x: ["-100%", "100%"] }}
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  ease: "linear",
                }}
                style={{ width: "45%" }}
              />
            </div>
          </div>

          <p className="mt-6 text-xs text-gray-500">
            Keep this page open. You will enter automatically
            when the host admits you.
          </p>

          <button
            onClick={() => router.replace("/dashboard")}
            className="mt-7 w-full rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold text-gray-300 transition hover:bg-white/10"
          >
            Cancel and return
          </button>
        </motion.div>
      </div>
    );
  }

  // --------------------------------------------------
  // REJECTED SCREEN
  // --------------------------------------------------

  if (waitingRejected) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090D18] px-5 text-white">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#151C2C] p-8 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-500/10">
            <UserRoundX
              size={36}
              className="text-red-400"
            />
          </div>

          <h1 className="mt-6 text-2xl font-bold">
            Request declined
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-400">
            {waitingMessage}
          </p>

          <button
            onClick={() => router.replace("/dashboard")}
            className="mt-7 w-full rounded-xl bg-[#315A9B] px-5 py-3 text-sm font-semibold transition hover:bg-[#426EAF]"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // LOADING LIVEKIT
  // --------------------------------------------------

  if (
    !joinReady ||
    isConnecting ||
    (!isConnected && !liveKitError && !meetingError)
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090D18] text-white">
        <div className="text-center">
          <Loader2
            size={38}
            className="mx-auto animate-spin text-[#8FAFE0]"
          />

          <p className="mt-4 text-sm text-gray-300">
            Connecting to MeetFlow...
          </p>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // ERROR
  // --------------------------------------------------

  if (meetingError || liveKitError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090D18] px-5 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#151C2C] p-7 text-center">
          <AlertCircle
            size={42}
            className="mx-auto text-red-400"
          />

          <h2 className="mt-4 text-xl font-bold">
            Unable to join meeting
          </h2>

          <p className="mt-2 break-words text-sm text-gray-400">
            {meetingError || liveKitError}
          </p>

          <button
            onClick={() => router.push("/dashboard")}
            className="mt-6 rounded-xl bg-[#315A9B] px-6 py-3 text-sm font-semibold hover:bg-[#426EAF]"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // MAIN MEETING UI
  // --------------------------------------------------

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#090D18] text-white">

      {/* HEADER */}

      <header className="flex h-[68px] shrink-0 items-center justify-between border-b border-white/10 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#315A9B] font-extrabold">
            M
          </div>

          <div>
            <h1 className="text-sm font-bold sm:text-base">
              MeetFlow
            </h1>

            <p className="text-[10px] text-gray-400">
              Live video meeting
            </p>
          </div>
        </div>

        <div className="hidden items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2 sm:flex">
          <ShieldCheck
            size={16}
            className={
              socketConnected
                ? "text-green-400"
                : "text-yellow-400"
            }
          />

          <span className="text-xs text-gray-300">
            {socketConnected ? "Connected" : "Reconnecting..."}
          </span>
        </div>

        <button
          onClick={copyMeetingId}
          className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 hover:bg-white/10"
        >
          <span className="hidden sm:inline">
            {meetingCode}
          </span>
          <Copy size={14} />
        </button>
      </header>

      {/* MAIN */}

      <div className="flex min-h-0 flex-1 overflow-hidden">

        <main className="flex min-w-0 flex-1 flex-col p-3 sm:p-5">

          {/* MEETING INFORMATION */}

          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold sm:text-lg">
                {meeting?.title || "MeetFlow Meeting"}
              </h2>

              <p className="mt-1 text-[11px] text-gray-400">
                {participants.length} participants · {meetingCode}
                {isHost ? " · Host" : ""}
                {isScreenSharing ? " · Sharing screen" : ""}
              </p>
            </div>

            <button
              onClick={() =>
                setActivePanel(
                  activePanel === "participants"
                    ? ""
                    : "participants"
                )
              }
              className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-xs text-gray-300 hover:bg-white/10 lg:hidden"
            >
              <Users size={15} />
              {participants.length}
            </button>
          </div>

          {/* VIDEO GRID */}

          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {participants.map(({ participant, isLocal }) => (
                <motion.div
                  key={participant.identity}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <VideoTile
                    participant={participant}
                    isLocal={isLocal}
                    isMicEnabled={
                      isLocal
                        ? isMicEnabled
                        : participant.isMicrophoneEnabled
                    }
                    isCameraEnabled={
                      isLocal
                        ? isCameraEnabled
                        : participant.isCameraEnabled
                    }
                  />
                </motion.div>
              ))}

              {participants.length === 0 && (
                <div className="flex min-h-[250px] items-center justify-center rounded-2xl border border-white/10 bg-[#151C2C] text-sm text-gray-400">
                  Waiting for participants...
                </div>
              )}
            </div>
          </div>

          {/* CONTROLS */}

          <div className="relative mt-4 flex shrink-0 items-center justify-center gap-2 sm:gap-3">

            <button
              onClick={toggleMicrophone}
              disabled={!isMicEnabled && !myPermissions.canUnmute}
              title={
                isMicEnabled
                  ? "Turn microphone off"
                  : myPermissions.canUnmute
                    ? "Turn microphone on"
                    : "Host disabled your microphone"
              }
              className={`flex h-12 w-12 items-center justify-center rounded-2xl transition sm:h-14 sm:w-14 ${
                isMicEnabled
                  ? "bg-[#202A3B] hover:bg-[#2B374C]"
                  : "bg-red-500 hover:bg-red-600"
              }`}
            >
              {isMicEnabled ? (
                <Mic size={20} />
              ) : (
                <MicOff size={20} />
              )}
            </button>

            <button
              onClick={toggleCamera}
              disabled={!isCameraEnabled && !myPermissions.canEnableVideo}
              title={
                isCameraEnabled
                  ? "Turn camera off"
                  : myPermissions.canEnableVideo
                    ? "Turn camera on"
                    : "Host disabled your camera"
              }
              className={`flex h-12 w-12 items-center justify-center rounded-2xl transition sm:h-14 sm:w-14 ${
                isCameraEnabled
                  ? "bg-[#202A3B] hover:bg-[#2B374C]"
                  : "bg-red-500 hover:bg-red-600"
              }`}
            >
              {isCameraEnabled ? (
                <Video size={20} />
              ) : (
                <VideoOff size={20} />
              )}
            </button>

            <button
              onClick={handleScreenShare}
              disabled={
                !isConnected ||
                screenShareLoading ||
                !myPermissions.canShareScreen
              }
              title={
                isScreenSharing
                  ? "Stop screen sharing"
                  : "Share screen"
              }
              className={`flex h-12 w-12 items-center justify-center rounded-2xl transition sm:h-14 sm:w-14 ${
                isScreenSharing
                  ? "bg-[#315A9B]"
                  : "bg-[#202A3B] hover:bg-[#2B374C]"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {screenShareLoading ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <MonitorUp size={20} />
              )}
            </button>

            <button
              onClick={() =>
                setActivePanel(activePanel === "chat" ? "" : "chat")
              }
              title="Meeting chat"
              disabled={chatDisabled}
              className={`flex h-12 w-12 items-center justify-center rounded-2xl transition sm:h-14 sm:w-14 ${
                activePanel === "chat"
                  ? "bg-[#315A9B]"
                  : "bg-[#202A3B] hover:bg-[#2B374C]"
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              <MessageSquare size={20} />
            </button>

            <button
              onClick={() =>
                setActivePanel(
                  activePanel === "participants"
                    ? ""
                    : "participants"
                )
              }
              title="Participants"
              className={`hidden h-12 w-12 items-center justify-center rounded-2xl transition sm:flex sm:h-14 sm:w-14 ${
                activePanel === "participants"
                  ? "bg-[#315A9B]"
                  : "bg-[#202A3B] hover:bg-[#2B374C]"
              }`}
            >
              <Users size={20} />
            </button>

            <button
              onClick={toggleHand}
              title={handRaised ? "Lower hand" : "Raise hand"}
              className={`hidden h-12 w-12 items-center justify-center rounded-2xl transition sm:flex sm:h-14 sm:w-14 ${
                handRaised
                  ? "bg-[#315A9B]"
                  : "bg-[#202A3B] hover:bg-[#2B374C]"
              }`}
            >
              <Hand size={20} />
            </button>

            <button
              onClick={handleMeetingAction}
              disabled={leaving}
              title={
                isHost
                  ? "End meeting for everyone"
                  : "Leave meeting"
              }
              className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-red-600 px-4 transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 sm:h-14 sm:px-5"
            >
              {leaving ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <PhoneOff size={19} />
              )}

              <span className="text-[11px] font-bold sm:text-xs">
                {isHost ? "End Meeting" : "Leave"}
              </span>
            </button>

            {screenShareError && (
              <p className="absolute bottom-16 left-1/2 z-10 w-max max-w-[90vw] -translate-x-1/2 rounded-lg bg-red-500/15 px-3 py-2 text-center text-xs text-red-300">
                {screenShareError}
              </p>
            )}
          </div>
        </main>

        {/* SIDE PANEL */}

        <AnimatePresence>
          {activePanel && (
            <>
              <button
                aria-label="Close side panel"
                onClick={() => setActivePanel("")}
                className="fixed inset-0 z-20 bg-black/40 lg:hidden"
              />

              <motion.aside
                initial={{ x: 320, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 320, opacity: 0 }}
                className="fixed bottom-0 right-0 top-0 z-30 flex w-[min(88vw,360px)] flex-col border-l border-white/10 bg-[#111827] lg:relative lg:z-10 lg:w-[330px]"
              >
                <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-white/10 px-5">
                  <h3 className="font-bold">
                    {activePanel === "chat"
                      ? "Meeting Chat"
                      : "Participants"}
                  </h3>

                  <button
                    onClick={() => setActivePanel("")}
                    className="rounded-lg p-2 text-gray-400 hover:bg-white/10"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* CHAT PANEL */}

                {activePanel === "chat" ? (
                  <>
                    <div
                      ref={messageListRef}
                      className="flex-1 space-y-5 overflow-y-auto p-4"
                    >
                      {hasMoreMessages && (
                        <button
                          onClick={loadOlderMessages}
                          disabled={loadingOlderMessages}
                          className="w-full rounded-lg bg-white/5 py-2 text-xs text-gray-400 hover:bg-white/10 disabled:opacity-50"
                        >
                          {loadingOlderMessages
                            ? "Loading..."
                            : "Load older messages"}
                        </button>
                      )}

                      {messages.length === 0 && (
                        <p className="py-10 text-center text-xs text-gray-500">
                          No messages yet. Start the conversation!
                        </p>
                      )}

                      {messages.map((msg, index) => {
                        const senderName =
                          msg.sender?.name || "Participant";

                        const isOwnMessage =
                          getId(msg.sender) === currentUserId;

                        return (
                          <div
                            key={msg._id || index}
                            className="group"
                          >
                            {msg.replyTo && (
                              <div className="mb-1 rounded-lg border-l-2 border-[#8FAFE0] bg-white/5 px-3 py-2 text-xs">
                                <p className="font-semibold text-[#8FAFE0]">
                                  {msg.replyTo.sender?.name ||
                                    "Participant"}
                                </p>

                                <p className="mt-1 break-words text-gray-400">
                                  {msg.replyTo.isDeleted
                                    ? "This message was deleted"
                                    : msg.replyTo.content}
                                </p>
                              </div>
                            )}

                            <div className="mb-1 flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="truncate text-xs font-semibold text-[#8FAFE0]">
                                  {isOwnMessage
                                    ? "You"
                                    : senderName}
                                </span>

                                <span className="text-[10px] text-gray-500">
                                  {formatTime(msg.createdAt)}
                                </span>

                                {msg.isEdited && (
                                  <span className="text-[10px] text-gray-500">
                                    edited
                                  </span>
                                )}
                              </div>

                              {!msg.isDeleted && (
                                <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                                  <button
                                    type="button"
                                    onClick={() => handleReply(msg)}
                                    title="Reply"
                                    className="rounded p-1 text-gray-400 hover:bg-white/10 hover:text-white"
                                  >
                                    <Reply size={13} />
                                  </button>

                                  {isOwnMessage && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleEdit(msg)}
                                        title="Edit message"
                                        className="rounded p-1 text-gray-400 hover:bg-white/10 hover:text-white"
                                      >
                                        <Pencil size={13} />
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDeleteMessage(msg)
                                        }
                                        title="Delete message"
                                        className="rounded p-1 text-gray-400 hover:bg-red-500/10 hover:text-red-400"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>

                            <div
                              className={`rounded-xl px-3 py-2 text-sm ${
                                isOwnMessage
                                  ? "bg-[#233B61] text-white"
                                  : "bg-white/5 text-gray-200"
                              }`}
                            >
                              {msg.isDeleted ? (
                                <span className="italic text-gray-500">
                                  This message was deleted
                                </span>
                              ) : (
                                <p className="whitespace-pre-wrap break-words">
                                  {msg.content}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {typingUsers.length > 0 && (
                        <p className="text-xs italic text-gray-500">
                          Someone is typing...
                        </p>
                      )}

                      <div ref={chatEndRef} />
                    </div>

                    {chatDisabled ? (
                      <div className="border-t border-white/10 p-4 text-center text-xs text-gray-500">
                        Chat is disabled for you in this meeting.
                      </div>
                    ) : (
                      <>
                        {(replyingTo || editingMessageId) && (
                          <div className="mx-4 mb-2 flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                            <div className="min-w-0">
                              <p className="text-[10px] font-semibold text-[#8FAFE0]">
                                {editingMessageId
                                  ? "Editing message"
                                  : `Replying to ${
                                      replyingTo?.sender?.name ||
                                      "Participant"
                                    }`}
                              </p>

                              <p className="truncate text-xs text-gray-400">
                                {editingMessageId
                                  ? editContent
                                  : replyingTo?.content}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={cancelChatAction}
                              className="ml-2 rounded p-1 text-gray-400 hover:bg-white/10"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        )}

                        <form
                          onSubmit={submitChatAction}
                          className="flex shrink-0 gap-2 border-t border-white/10 p-4"
                        >
                          <input
                            value={
                              editingMessageId
                                ? editContent
                                : message
                            }
                            onChange={(event) => {
                              if (editingMessageId) {
                                setEditContent(event.target.value);
                              } else {
                                handleChatTyping(event.target.value);
                              }
                            }}
                            placeholder={
                              editingMessageId
                                ? "Edit your message..."
                                : replyingTo
                                  ? "Write your reply..."
                                  : "Type a message..."
                            }
                            maxLength={2000}
                            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm outline-none placeholder:text-gray-500 focus:border-[#315A9B]"
                          />

                          <button
                            type="submit"
                            disabled={
                              !(
                                editingMessageId
                                  ? editContent
                                  : message
                              ).trim() || sendingMessage
                            }
                            className="rounded-xl bg-[#315A9B] px-3 text-white hover:bg-[#426EAF] disabled:opacity-50"
                          >
                            {sendingMessage ? (
                              <Loader2
                                size={17}
                                className="animate-spin"
                              />
                            ) : (
                              <Send size={17} />
                            )}
                          </button>
                        </form>
                      </>
                    )}
                  </>
                ) : (

                  /* PARTICIPANTS PANEL */

                  <div className="flex-1 overflow-y-auto p-4">

                    {/* WAITING ROOM SECTION - HOST ONLY */}

                    {isHost && (
                      <div className="mb-6">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#8FAFE0]">
                            Waiting to join
                          </p>

                          <span className="rounded-full bg-[#315A9B]/20 px-2.5 py-1 text-xs font-bold text-[#8FAFE0]">
                            {waitingParticipants.length}
                          </span>
                        </div>

                        {waitingActionError && (
                          <p className="mb-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                            {waitingActionError}
                          </p>
                        )}

                        {waitingParticipants.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-4 text-center">
                            <Clock
                              size={23}
                              className="mx-auto text-gray-500"
                            />

                            <p className="mt-2 text-xs text-gray-500">
                              No one is waiting right now.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {waitingParticipants.map((item) => {
                              const isBusy =
                                waitingActionId === String(item._id);

                              const participantName =
                                item.user?.name ||
                                item.user?.email ||
                                "Guest";

                              return (
                                <div
                                  key={item._id}
                                  className="rounded-xl border border-[#315A9B]/30 bg-[#315A9B]/10 p-3"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#315A9B] text-xs font-bold">
                                      {participantName
                                        .split(" ")
                                        .map((part) => part[0])
                                        .join("")
                                        .slice(0, 2)
                                        .toUpperCase()}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-sm font-semibold">
                                        {participantName}
                                      </p>

                                      <p className="mt-1 text-[10px] text-gray-400">
                                        Waiting for approval
                                      </p>
                                    </div>
                                  </div>

                                  <div className="mt-3 grid grid-cols-2 gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleAdmitParticipant(item)
                                      }
                                      disabled={isBusy}
                                      className="flex items-center justify-center gap-2 rounded-lg bg-[#315A9B] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#426EAF] disabled:opacity-50"
                                    >
                                      {isBusy ? (
                                        <Loader2
                                          size={14}
                                          className="animate-spin"
                                        />
                                      ) : (
                                        <Check size={14} />
                                      )}
                                      Admit
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRejectParticipant(item)
                                      }
                                      disabled={isBusy}
                                      className="flex items-center justify-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
                                    >
                                      <X size={14} />
                                      Reject
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="my-5 border-t border-white/10" />
                      </div>
                    )}

                    {/* JOINED PARTICIPANTS */}

                    <p className="mb-4 text-xs font-semibold text-gray-400">
                      IN THIS MEETING ({participants.length})
                    </p>

                    {participantActionError && (
                      <p className="mb-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                        {participantActionError}
                      </p>
                    )}

                    <div className="space-y-4">
                      {participants.map(({ participant, isLocal }) => {
                        const participantRecord = participantRecords.find(
                          (item) =>
                            getId(item.user) ===
                            String(participant.identity)
                        );

                        const permissions =
                          participantRecord?.permissions || {};

                        const isPermissionPanelOpen =
                          permissionPanelId ===
                          String(participantRecord?._id || "");

                        const isBusy =
                          participantActionId ===
                          String(participantRecord?._id || "");

                        const canManage =
                          isHost &&
                          !isLocal &&
                          participantRecord &&
                          !["host", "co-host"].includes(
                            participantRecord.role
                          );

                        return (
                          <div
                            key={participant.identity}
                            className="rounded-xl border border-white/10 bg-white/[0.03] p-3"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#315A9B] to-[#142B55] text-xs font-bold">
                                  {(participant.name ||
                                    participant.identity)
                                    .split(" ")
                                    .map((part) => part[0])
                                    .join("")
                                    .slice(0, 2)
                                    .toUpperCase()}
                                </div>

                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold">
                                    {participant.name ||
                                      participant.identity}
                                    {isLocal ? " (You)" : ""}
                                  </p>

                                  <div className="mt-1 flex flex-wrap items-center gap-2">
                                    {isLocal && isHost && (
                                      <span className="text-[10px] text-[#8FAFE0]">
                                        Meeting host
                                      </span>
                                    )}

                                    {participantRecord?.isHandRaised && (
                                      <span className="inline-flex items-center gap-1 text-[10px] text-amber-300">
                                        <Hand size={11} />
                                        Hand raised
                                      </span>
                                    )}

                                    {participantRecord?.role ===
                                      "co-host" && (
                                      <span className="text-[10px] text-[#8FAFE0]">
                                        Co-host
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                {(
                                  isLocal
                                    ? !isMicEnabled
                                    : !participant.isMicrophoneEnabled
                                ) ? (
                                  <MicOff
                                    size={15}
                                    className="text-red-400"
                                  />
                                ) : (
                                  <Mic
                                    size={15}
                                    className="text-gray-400"
                                  />
                                )}

                                {canManage && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleMuteParticipant(
                                          participantRecord
                                        )
                                      }
                                      disabled={
                                        isBusy ||
                                        participantRecord.isMuted
                                      }
                                      title={
                                        participantRecord.isMuted
                                          ? "Already muted"
                                          : "Mute participant"
                                      }
                                      className="rounded-lg p-2 text-gray-300 transition hover:bg-white/10 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      {isBusy ? (
                                        <Loader2
                                          size={15}
                                          className="animate-spin"
                                        />
                                      ) : (
                                        <VolumeX size={15} />
                                      )}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveParticipant(
                                          participantRecord
                                        )
                                      }
                                      disabled={isBusy}
                                      title="Remove participant"
                                      className="rounded-lg p-2 text-gray-300 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
                                    >
                                      <UserX size={15} />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPermissionPanelId(
                                          isPermissionPanelOpen
                                            ? ""
                                            : String(
                                                participantRecord._id
                                              )
                                        )
                                      }
                                      title="Manage permissions"
                                      className={`rounded-lg p-2 transition hover:bg-white/10 ${
                                        isPermissionPanelOpen
                                          ? "text-[#8FAFE0]"
                                          : "text-gray-300"
                                      }`}
                                    >
                                      <Settings2 size={15} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {canManage &&
                              isPermissionPanelOpen && (
                                <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                                    Participant permissions
                                  </p>

                                  {[
                                    [
                                      "canUnmute",
                                      "Allow microphone",
                                    ],
                                    [
                                      "canEnableVideo",
                                      "Allow camera",
                                    ],
                                    [
                                      "canShareScreen",
                                      "Allow screen sharing",
                                    ],
                                    [
                                      "canSendChat",
                                      "Allow chat messages",
                                    ],
                                  ].map(([key, label]) => (
                                    <label
                                      key={key}
                                      className="flex cursor-pointer items-center justify-between gap-3 text-xs text-gray-300"
                                    >
                                      <span>{label}</span>

                                      <input
                                        type="checkbox"
                                        checked={
                                          permissions[key] !== false
                                        }
                                        disabled={isBusy}
                                        onChange={(event) =>
                                          handlePermissionChange(
                                            participantRecord,
                                            key,
                                            event.target.checked
                                          )
                                        }
                                        className="h-4 w-4 accent-[#527DBA]"
                                      />
                                    </label>
                                  ))}
                                </div>
                              )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}