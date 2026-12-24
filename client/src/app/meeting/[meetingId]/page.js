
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
  NotebookPen,
  Captions,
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
  UserRoundX,
} from "lucide-react";

import useLiveKit from "@/hooks/useLiveKit";
import VideoTile from "@/components/meeting/VideoTile";
import MeetingNotesPanel from "@/components/meeting/MeetingNotesPanel";
import MeetingTranscriptPanel from "@/components/meeting/MeetingTranscriptPanel";
import LateJoinerBanner from "@/components/meeting/LateJoinerBanner";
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

// LiveKit identity format: userId:deviceId
// Old identities containing only userId are also supported.
const getLiveKitUserId = (participant) => {
  const identity = String(participant?.identity || "");
  return identity.split(":")[0];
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
  // Transcript panel ek baar khulne ke baad mounted rehta hai,
  // taaki panel band karne par bhi boli hui baat save hoti rahe.
  const [transcriptMounted, setTranscriptMounted] = useState(false);
  // Kaun-kaun transcript chala raha hai (sabko indicator dikhta hai)
  const [transcriptUsers, setTranscriptUsers] = useState({});
  const [handRaised, setHandRaised] = useState(false);

  // Transcript ON/OFF indicator: koi bhi transcript chalaye to
  // meeting me sabko upar laal nishan dikhta hai.
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleStatus = (payload) => {
      if (!payload || String(payload.meetingId) !== String(meetingId)) {
        return;
      }

      setTranscriptUsers((prev) => {
        const next = { ...prev };

        if (payload.active) {
          next[payload.userId] = payload.userName || "Participant";
        } else {
          delete next[payload.userId];
        }

        return next;
      });
    };

    socket.on("transcript:status", handleStatus);

    return () => {
      socket.off("transcript:status", handleStatus);
    };
  }, [meetingId]);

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

  useEffect(() => {
    if (!joinReady || !isHost) return;

    refreshWaitingParticipants();
  }, [joinReady, isHost, meetingId]);

  // --------------------------------------------------
  // SOCKET.IO CONNECTION
  // --------------------------------------------------

  useEffect(() => {
    if (!meetingId) return;

    let socket;

    try {
      socket = getSocket();
    } catch (error) {
      console.error("Socket initialization failed:", error);
      return;
    }

    if (!socket) return;

    const handleConnect = () => {
      setSocketConnected(true);

      if (joinReadyRef.current) {
        socket.emit("meeting:join", { meetingId });
      }

      if (isWaiting) {
        socket.emit("meeting:waiting:join", { meetingId });
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleConnectError = (error) => {
      console.error("Meeting socket error:", error.message);
      setSocketConnected(false);
    };

    const handleMessageReceive = (newMessage) => {
      if (
        getId(newMessage?.conversation || newMessage?.meeting) !==
          meetingId &&
        getId(newMessage?.meetingId) !== meetingId
      ) {
        return;
      }

      setMessages((previous) => {
        const incomingId = getId(newMessage);

        if (
          incomingId &&
          previous.some((item) => getId(item) === incomingId)
        ) {
          return previous;
        }

        return [...previous, newMessage];
      });
    };

    const handleMessageUpdated = (updatedMessage) => {
      setMessages((previous) =>
        previous.map((item) =>
          getId(item) === getId(updatedMessage)
            ? { ...item, ...updatedMessage }
            : item
        )
      );
    };

    const handleMessageDeleted = (payload) => {
      const deletedId = getId(payload?.message || payload);

      if (!deletedId) return;

      setMessages((previous) =>
        previous.filter((item) => getId(item) !== deletedId)
      );
    };

    const handleParticipantJoined = (payload) => {
      const participant =
        payload?.participant || payload;

      if (!participant) return;

      setParticipantRecords((previous) => {
        const participantId = getId(participant.user || participant);

        if (
          participantId &&
          previous.some(
            (item) =>
              getId(item.user || item) === participantId
          )
        ) {
          return previous.map((item) =>
            getId(item.user || item) === participantId
              ? { ...item, ...participant }
              : item
          );
        }

        return [...previous, participant];
      });
    };

    const handleParticipantLeft = (payload) => {
      const participantId = getId(
        payload?.userId ||
        payload?.participantId ||
        payload?.user ||
        payload
      );

      if (!participantId) return;

      setParticipantRecords((previous) =>
        previous.filter(
          (item) => getId(item.user || item) !== participantId
        )
      );
    };

    const handleParticipantUpdated = (payload) => {
      const participant =
        payload?.participant || payload;

      const participantId = getId(
        participant?.user || participant
      );

      if (!participantId) return;

      setParticipantRecords((previous) =>
        previous.map((item) =>
          getId(item.user || item) === participantId
            ? { ...item, ...participant }
            : item
        )
      );
    };

    const handleHandRaised = (payload) => {
      const participantId = getId(
        payload?.userId || payload?.user || payload
      );

      if (!participantId) return;

      setParticipantRecords((previous) =>
        previous.map((item) =>
          getId(item.user || item) === participantId
            ? { ...item, isHandRaised: true }
            : item
        )
      );
    };

    const handleHandLowered = (payload) => {
      const participantId = getId(
        payload?.userId || payload?.user || payload
      );

      if (!participantId) return;

      setParticipantRecords((previous) =>
        previous.map((item) =>
          getId(item.user || item) === participantId
            ? { ...item, isHandRaised: false }
            : item
        )
      );
    };

    const handleTyping = (payload) => {
      const typingUserId = getId(
        payload?.userId || payload?.user
      );

      if (!typingUserId || typingUserId === currentUserId) return;

      setTypingUsers((previous) => {
        if (previous.some((item) => getId(item) === typingUserId)) {
          return previous;
        }

        return [
          ...previous,
          payload.user || { _id: typingUserId, name: "Someone" },
        ];
      });
    };

    const handleStopTyping = (payload) => {
      const typingUserId = getId(
        payload?.userId || payload?.user
      );

      setTypingUsers((previous) =>
        previous.filter((item) => getId(item) !== typingUserId)
      );
    };

    const handleWaitingParticipant = (payload) => {
      const participant =
        payload?.participant || payload;

      if (!participant) return;

      setWaitingParticipants((previous) => {
        const participantId = getId(
          participant.user || participant
        );

        if (
          previous.some(
            (item) =>
              getId(item.user || item) === participantId
          )
        ) {
          return previous;
        }

        return [...previous, participant];
      });
    };

    const handleWaitingParticipantRemoved = (payload) => {
      const participantId = getId(
        payload?.userId ||
        payload?.participantId ||
        payload?.user ||
        payload
      );

      setWaitingParticipants((previous) =>
        previous.filter(
          (item) => getId(item.user || item) !== participantId
        )
      );
    };

    const handleMeetingAdmitted = async (payload) => {
      if (
        getId(payload?.meetingId) &&
        getId(payload.meetingId) !== meetingId
      ) {
        return;
      }

      if (admissionInProgressRef.current || joinReadyRef.current) {
        return;
      }

      admissionInProgressRef.current = true;

      try {
        await loadApprovedMeeting();
      } catch (error) {
        console.error("Meeting admission failed:", error);

        setMeetingError(
          error.response?.data?.message ||
            "Unable to enter the meeting. Please try again."
        );
      } finally {
        admissionInProgressRef.current = false;
      }
    };

    const handleMeetingRejected = (payload) => {
      setWaitingRejected(true);
      setIsWaiting(false);

      setWaitingMessage(
        payload?.message ||
          "The host did not approve your request."
      );
    };

    const handleMeetingEnded = (payload) => {
      if (
        payload?.meetingId &&
        getId(payload.meetingId) !== meetingId
      ) {
        return;
      }

      meetingEndedRef.current = true;
      joinReadyRef.current = false;
      setJoinReady(false);

      disconnectFromRoom();

      setMeetingError(
        payload?.message || "The meeting has ended."
      );
    };

    const handleMeetingError = (payload) => {
      console.error(
        "Meeting socket error:",
        payload?.message || payload
      );
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);

    socket.on("message:receive", handleMessageReceive);
    socket.on("message:new", handleMessageReceive);
    socket.on("message:updated", handleMessageUpdated);
    socket.on("message:deleted", handleMessageDeleted);

    socket.on("participant:joined", handleParticipantJoined);
    socket.on("participant:left", handleParticipantLeft);
    socket.on("participant:updated", handleParticipantUpdated);

    socket.on("hand:raised", handleHandRaised);
    socket.on("hand:lowered", handleHandLowered);

    socket.on("typing:start", handleTyping);
    socket.on("typing:stop", handleStopTyping);

    socket.on("meeting:waiting:participant", handleWaitingParticipant);
    socket.on(
      "meeting:waiting:removed",
      handleWaitingParticipantRemoved
    );

    socket.on("meeting:admitted", handleMeetingAdmitted);
    socket.on("meeting:rejected", handleMeetingRejected);
    socket.on("meeting:ended", handleMeetingEnded);
    socket.on("meeting:error", handleMeetingError);

    if (socket.connected) {
      handleConnect();
    } else {
      socket.connect();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);

      socket.off("message:receive", handleMessageReceive);
      socket.off("message:new", handleMessageReceive);
      socket.off("message:updated", handleMessageUpdated);
      socket.off("message:deleted", handleMessageDeleted);

      socket.off("participant:joined", handleParticipantJoined);
      socket.off("participant:left", handleParticipantLeft);
      socket.off("participant:updated", handleParticipantUpdated);

      socket.off("hand:raised", handleHandRaised);
      socket.off("hand:lowered", handleHandLowered);

      socket.off("typing:start", handleTyping);
      socket.off("typing:stop", handleStopTyping);

      socket.off(
        "meeting:waiting:participant",
        handleWaitingParticipant
      );

      socket.off(
        "meeting:waiting:removed",
        handleWaitingParticipantRemoved
      );

      socket.off("meeting:admitted", handleMeetingAdmitted);
      socket.off("meeting:rejected", handleMeetingRejected);
      socket.off("meeting:ended", handleMeetingEnded);
      socket.off("meeting:error", handleMeetingError);
    };
  }, [meetingId, currentUserId, isWaiting]);

  // --------------------------------------------------
  // SOCKET ROOM JOIN / LEAVE
  // --------------------------------------------------

  useEffect(() => {
    if (!joinReady || !meetingId) return;

    let socket;

    try {
      socket = getSocket();
    } catch (error) {
      console.error("Socket unavailable:", error);
      return;
    }

    if (!socket) return;

    const joinRoom = () => {
      socket.emit("meeting:join", { meetingId });
    };

    if (socket.connected) {
      joinRoom();
    } else {
      socket.connect();
      socket.once("connect", joinRoom);
    }

    return () => {
      socket.off("connect", joinRoom);
      socket.emit("meeting:leave", { meetingId });
    };
  }, [joinReady, meetingId]);

  // --------------------------------------------------
  // CHAT: SEND MESSAGE
  // --------------------------------------------------

  const handleSendMessage = async (event) => {
    event?.preventDefault();

    const content = message.trim();

    if (!content || sendingMessage || chatDisabled) return;

    try {
      setSendingMessage(true);

      const payload = {
        content,
        meetingId,
        ...(replyingTo
          ? { replyTo: getId(replyingTo) }
          : {}),
      };

      const response =
        await meetingService.sendMessage(meetingId, payload);

      const sentMessage =
        response.message || response.data?.message;

      if (sentMessage) {
        setMessages((previous) => {
          const sentId = getId(sentMessage);

          if (
            sentId &&
            previous.some((item) => getId(item) === sentId)
          ) {
            return previous;
          }

          return [...previous, sentMessage];
        });
      }

      setMessage("");
      setReplyingTo(null);

      const socket = getSocket();

      if (socket?.connected) {
        socket.emit("typing:stop", { meetingId });
      }
    } catch (error) {
      console.error("Message send failed:", error);

      setParticipantActionError(
        error.response?.data?.message ||
          "Unable to send message."
      );
    } finally {
      setSendingMessage(false);
    }
  };

  // --------------------------------------------------
  // CHAT: LOAD OLDER MESSAGES
  // --------------------------------------------------

  const loadOlderMessages = async () => {
    if (!hasMoreMessages || loadingOlderMessages) return;

    try {
      setLoadingOlderMessages(true);

      const nextPage = messagePage + 1;

      const response =
        await meetingService.getMessages(
          meetingId,
          nextPage,
          50
        );

      const olderMessages = response.messages || [];

      setMessages((previous) => {
        const existingIds = new Set(
          previous.map((item) => getId(item))
        );

        const uniqueOlder = olderMessages.filter(
          (item) => !existingIds.has(getId(item))
        );

        return [...uniqueOlder, ...previous];
      });

      setMessagePage(nextPage);
      setHasMoreMessages(
        response.pagination?.hasMore || false
      );
    } catch (error) {
      console.error("Unable to load older messages:", error);
    } finally {
      setLoadingOlderMessages(false);
    }
  };

  // --------------------------------------------------
  // CHAT: TYPING INDICATOR
  // --------------------------------------------------

  const handleMessageInput = (value) => {
    setMessage(value);

    const socket = getSocket();

    if (!socket?.connected || chatDisabled) return;

    socket.emit("typing:start", { meetingId });

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing:stop", { meetingId });
    }, 1500);
  };

  // --------------------------------------------------
  // CHAT: EDIT MESSAGE
  // --------------------------------------------------

  const handleEditMessage = async (messageId) => {
    const content = editContent.trim();

    if (!content) return;

    try {
      const response =
        await meetingService.updateMessage(
          meetingId,
          messageId,
          { content }
        );

      const updatedMessage =
        response.message || response.data?.message;

      setMessages((previous) =>
        previous.map((item) =>
          getId(item) === messageId
            ? { ...item, ...(updatedMessage || { content }) }
            : item
        )
      );

      setEditingMessageId(null);
      setEditContent("");
    } catch (error) {
      console.error("Message update failed:", error);

      setParticipantActionError(
        error.response?.data?.message ||
          "Unable to update message."
      );
    }
  };

  // --------------------------------------------------
  // CHAT: DELETE MESSAGE
  // --------------------------------------------------

  const handleDeleteMessage = async (
    messageId,
    deleteForEveryone = false
  ) => {
    try {
      await meetingService.deleteMessage(
        meetingId,
        messageId,
        { deleteForEveryone }
      );

      setMessages((previous) =>
        previous.filter((item) => getId(item) !== messageId)
      );
    } catch (error) {
      console.error("Message deletion failed:", error);

      setParticipantActionError(
        error.response?.data?.message ||
          "Unable to delete message."
      );
    }
  };

  // --------------------------------------------------
  // RAISE / LOWER HAND
  // --------------------------------------------------

  const handleToggleHand = async () => {
    try {
      const socket = getSocket();

      if (!socket?.connected) {
        throw new Error("Connection unavailable. Please try again.");
      }

      const nextState = !handRaised;

      socket.emit(
        nextState ? "hand:raise" : "hand:lower",
        { meetingId }
      );

      setHandRaised(nextState);

      setParticipantRecords((previous) =>
        previous.map((item) =>
          getId(item.user || item) === currentUserId
            ? { ...item, isHandRaised: nextState }
            : item
        )
      );
    } catch (error) {
      setParticipantActionError(
        error.message || "Unable to update hand status."
      );
    }
  };

  // --------------------------------------------------
  // HOST: ADMIT / REJECT PARTICIPANTS
  // --------------------------------------------------

  const handleWaitingAction = async (participantId, action) => {
    if (!participantId || waitingActionId) return;

    try {
      setWaitingActionId(participantId);
      setWaitingActionError("");

      if (action === "admit") {
        await meetingService.admitParticipant(
          meetingId,
          participantId
        );
      } else {
        await meetingService.rejectParticipant(
          meetingId,
          participantId
        );
      }

      setWaitingParticipants((previous) =>
        previous.filter(
          (item) =>
            getId(item.user || item) !== participantId
        )
      );
    } catch (error) {
      setWaitingActionError(
        error.response?.data?.message ||
          "Unable to update waiting participant."
      );
    } finally {
      setWaitingActionId("");
    }
  };

  // --------------------------------------------------
  // HOST: MUTE PARTICIPANT
  // --------------------------------------------------

  const handleMuteParticipant = async (participantId) => {
    if (!participantId || participantActionId) return;

    try {
      setParticipantActionId(participantId);
      setParticipantActionError("");

      await meetingService.muteParticipant(
        meetingId,
        participantId
      );

      setParticipantRecords((previous) =>
        previous.map((item) =>
          getId(item.user || item) === participantId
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

  const handleRemoveParticipant = async (participantId) => {
    if (!participantId || participantActionId) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove this participant?"
    );

    if (!confirmed) return;

    try {
      setParticipantActionId(participantId);
      setParticipantActionError("");

      await meetingService.removeParticipant(
        meetingId,
        participantId
      );

      setParticipantRecords((previous) =>
        previous.filter(
          (item) => getId(item.user || item) !== participantId
        )
      );

      setPermissionPanelId("");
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
  // HOST: UPDATE PARTICIPANT PERMISSIONS
  // --------------------------------------------------

  const handleUpdatePermission = async (
    participantId,
    permission,
    value
  ) => {
    if (!participantId || participantActionId) return;

    try {
      setParticipantActionId(participantId);
      setParticipantActionError("");

      const permissions = {
        ...(participantRecords.find(
          (item) =>
            getId(item.user || item) === participantId
        )?.permissions || {}),
        [permission]: value,
      };

      await meetingService.updateParticipantPermissions(
        meetingId,
        participantId,
        permissions
      );

      setParticipantRecords((previous) =>
        previous.map((item) =>
          getId(item.user || item) === participantId
            ? { ...item, permissions }
            : item
        )
      );

      if (participantId === currentUserId) {
        await syncPermissions(permissions);
      }
    } catch (error) {
      setParticipantActionError(
        error.response?.data?.message ||
          "Unable to update permissions."
      );
    } finally {
      setParticipantActionId("");
    }
  };

  // --------------------------------------------------
  // SCREEN SHARING
  // --------------------------------------------------

  const handleScreenShare = async () => {
    if (screenShareLoading) return;

    try {
      setScreenShareLoading(true);
      setScreenShareError("");

      if (!myPermissions.canShareScreen) {
        throw new Error(
          "The host has disabled screen sharing for you."
        );
      }

      await toggleScreenShare();
    } catch (error) {
      console.error("Screen sharing failed:", error);

      setScreenShareError(
        error.message || "Unable to share your screen."
      );
    } finally {
      setScreenShareLoading(false);
    }
  };

  // --------------------------------------------------
  // COPY MEETING LINK
  // --------------------------------------------------

  const handleCopyMeetingLink = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/meeting/${meetingId}`
      );
    } catch (error) {
      console.error("Copy meeting link failed:", error);
    }
  };

  // --------------------------------------------------
  // LEAVE MEETING
  // --------------------------------------------------

  const handleLeaveMeeting = async () => {
    if (leaving) return;

    try {
      setLeaving(true);

      joinReadyRef.current = false;
      setJoinReady(false);

      const socket = getSocket();

      if (socket?.connected) {
        socket.emit("meeting:leave", { meetingId });
      }

      await disconnectFromRoom();

      router.push("/dashboard");
    } catch (error) {
      console.error("Leave meeting failed:", error);

      router.push("/dashboard");
    } finally {
      setLeaving(false);
    }
  };

  // --------------------------------------------------
  // END MEETING FOR EVERYONE
  // --------------------------------------------------

  const handleEndMeeting = async () => {
    if (leaving || !isHost) return;

    const confirmed = window.confirm(
      "End this meeting for everyone?"
    );

    if (!confirmed) return;

    try {
      setLeaving(true);

      await meetingService.endMeeting(meetingId);

      meetingEndedRef.current = true;
      joinReadyRef.current = false;
      setJoinReady(false);

      const socket = getSocket();

      if (socket?.connected) {
        socket.emit("meeting:end", { meetingId });
      }

      await disconnectFromRoom();

      router.push("/dashboard");
    } catch (error) {
      console.error("End meeting failed:", error);

      setMeetingError(
        error.response?.data?.message ||
          "Unable to end the meeting."
      );

      setLeaving(false);
    }
  };

  // --------------------------------------------------
  // AUTO SCROLL CHAT
  // --------------------------------------------------

  useEffect(() => {
    if (activePanel === "chat") {
      chatEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }
  }, [messages, activePanel]);

  // --------------------------------------------------
  // CLEANUP TYPING TIMER
  // --------------------------------------------------

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  // --------------------------------------------------
  // PARTICIPANTS: LIVEKIT + DATABASE
  // --------------------------------------------------

  const participants = useMemo(() => {
    const liveParticipants = [];

    if (localParticipant) {
      liveParticipants.push({
        participant: localParticipant,
        isLocal: true,
      });
    }

    remoteParticipants?.forEach((participant) => {
      liveParticipants.push({
        participant,
        isLocal: false,
      });
    });

    return liveParticipants;
  }, [localParticipant, remoteParticipants]);

  // --------------------------------------------------
  // PARTICIPANT COUNT
  // --------------------------------------------------

  const participantCount = Math.max(
    participants.length,
    participantRecords.length
  );

  // --------------------------------------------------
  // MEETING DISPLAY DETAILS
  // --------------------------------------------------

  const meetingTitle =
    meeting?.title ||
    meeting?.name ||
    "MeetFlow Meeting";

  const meetingCode =
    meeting?.meetingCode ||
    meeting?.code ||
    meetingId;

  const isMeetingConnected =
    isConnected && joinReady && !isWaiting;

  // --------------------------------------------------
  // MESSAGE HELPERS
  // --------------------------------------------------

  const getMessageSender = (item) =>
    item?.sender || item?.user || {};

  const getMessageContent = (item) =>
    item?.content || item?.message || "";

  const isMyMessage = (item) =>
    getId(getMessageSender(item)) === currentUserId;

  const getParticipantName = (item) => {
    const person = item?.user || item?.participant || item;

    return (
      person?.name ||
      person?.fullName ||
      person?.email ||
      "Participant"
    );
  };

  const getParticipantInitial = (item) =>
    getParticipantName(item).charAt(0).toUpperCase();

  const getMessageTime = (item) =>
    formatTime(item?.createdAt || item?.timestamp);

  // --------------------------------------------------
  // UI: LOADING
  // --------------------------------------------------

  if (meetingLoading || isConnecting) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#090D18] px-4 text-white">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#142B55]">
            <Loader2 className="h-7 w-7 animate-spin text-blue-300" />
          </div>

          <div>
            <h2 className="text-lg font-semibold">
              Connecting to MeetFlow
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              Preparing your meeting room...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // UI: MEETING ERROR
  // --------------------------------------------------

  if (meetingError || liveKitError) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#090D18] px-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111827] p-6 text-center">
          <AlertCircle className="mx-auto h-12 w-12 text-red-400" />

          <h2 className="mt-4 text-xl font-semibold">
            Unable to open meeting
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            {meetingError || liveKitError}
          </p>

          <button
            onClick={() => router.push("/dashboard")}
            className="mt-6 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // UI: WAITING ROOM
  // --------------------------------------------------

  if (isWaiting || waitingRejected) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#090D18] px-4 text-white">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111827] p-7 text-center shadow-2xl"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#142B55]">
            {waitingRejected ? (
              <UserRoundX className="h-8 w-8 text-red-400" />
            ) : (
              <Clock className="h-8 w-8 animate-pulse text-blue-300" />
            )}
          </div>

          <h1 className="mt-5 text-2xl font-bold">
            {waitingRejected
              ? "Request not approved"
              : "Waiting for host"}
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            {waitingMessage}
          </p>

          {!waitingRejected && (
            <div className="mt-5 flex items-center justify-center gap-2 text-sm text-blue-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              Waiting for admission...
            </div>
          )}

          <button
            onClick={() => router.push("/dashboard")}
            className="mt-7 w-full rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold transition hover:bg-white/10"
          >
            Return to Dashboard
          </button>
        </motion.div>
      </div>
    );
  }

  // --------------------------------------------------
  // MAIN MEETING UI
  // --------------------------------------------------

  return (
    <div className="flex h-[100dvh] min-h-0 w-full flex-col overflow-hidden bg-[#090D18] text-white">

      {/* HEADER */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-3 sm:h-[68px] sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#142B55] font-bold text-blue-200">
            M
          </div>

          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold sm:text-base">
              {meetingTitle}
            </h1>

            <div className="flex items-center gap-2 text-[11px] text-slate-400 sm:text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  socketConnected ? "bg-emerald-400" : "bg-yellow-400"
                }`}
              />
              {socketConnected ? "Connected" : "Reconnecting"}
              <span>•</span>
              <span>{participantCount} participants</span>
              {Object.keys(transcriptUsers).length > 0 && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-medium text-red-300">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                    Transcript ON
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={handleCopyMeetingLink}
            className="flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-medium transition hover:bg-white/10"
          >
            <Copy className="h-4 w-4" />
            <span className="hidden sm:inline">Copy link</span>
          </button>

          <span className="hidden rounded-lg bg-[#142B55] px-3 py-2 text-xs font-medium text-blue-200 sm:block">
            {meetingCode}
          </span>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex min-h-0 min-w-0 flex-1 overflow-hidden">

        {/* VIDEO AREA */}
        <section className="flex min-w-0 flex-1 flex-col p-2 sm:p-5">

          {/* MEETING INFO */}
          <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold sm:text-base">
                Meeting room
              </h2>
              <p className="text-[11px] text-slate-500 sm:text-xs">
                Connect and collaborate in real time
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
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs transition hover:bg-white/10"
            >
              <Users className="h-4 w-4" />
              <span>{participantCount}</span>
            </button>
          </div>

          {/* VIDEO GRID */}
          <div className="min-h-0 flex-1 overflow-y-auto pb-2">
            {participants.length === 0 ? (
              <div className="flex h-full min-h-[200px] items-center justify-center rounded-2xl border border-white/10 bg-[#111827]">
                <div className="text-center">
                  <Users className="mx-auto h-10 w-10 text-slate-500" />
                  <p className="mt-3 text-sm text-slate-400">
                    Waiting for participants...
                  </p>
                </div>
              </div>
            ) : (
              <div
                className={`mx-auto grid w-full gap-2 sm:gap-3 ${
                  participants.length > 1
                    ? "grid-cols-2 sm:grid-cols-2 xl:grid-cols-3"
                    : "grid-cols-1 max-w-[520px]"
                }`}
              >
                {participants.map(({ participant, isLocal }) => {
                  // Important: LiveKit identity is userId:deviceId.
                  // Use only userId for matching database participant records.
                  const participantId = isLocal
                    ? currentUserId
                    : getLiveKitUserId(participant);

                  const record = participantRecords.find(
                    (item) =>
                      getId(item.user || item) === participantId
                  );

                  const isSameUser = participantId === currentUserId;

                  const participantName =
                    participant.name ||
                    record?.user?.name ||
                    (isSameUser ? "You" : "Participant");

                  return (
                    <div
                      key={participant.sid || participant.identity}
                      className="relative min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-[#111827]"
                    >
                      <VideoTile
                        participant={participant}
                        isLocal={isLocal}
                        isMicEnabled={
                          isLocal ? isMicEnabled : undefined
                        }
                        isCameraEnabled={
                          isLocal ? isCameraEnabled : undefined
                        }
                      />

                      <div className="absolute bottom-2 left-2 flex max-w-[85%] items-center gap-2 rounded-lg bg-black/65 px-2 py-1.5 backdrop-blur">
                        <span className="truncate text-[10px] font-medium sm:text-xs">
                          {isSameUser
                            ? isLocal
                              ? "You"
                              : `${participantName} (Your other device)`
                            : participantName}
                        </span>

                        {record?.isHandRaised && (
                          <Hand className="h-3.5 w-3.5 shrink-0 text-yellow-300" />
                        )}

                        {participant.isMicrophoneEnabled === false && (
                          <MicOff className="h-3.5 w-3.5 shrink-0 text-red-400" />
                        )}
                      </div>

                      {isHost && !isLocal && !isSameUser && (
                        <button
                          onClick={() =>
                            setPermissionPanelId(
                              permissionPanelId === participantId
                                ? ""
                                : participantId
                            )
                          }
                          className="absolute right-2 top-2 rounded-lg bg-black/65 p-2 text-white backdrop-blur transition hover:bg-black"
                          title="Participant settings"
                        >
                          <Settings2 className="h-4 w-4" />
                        </button>
                      )}

                      {permissionPanelId === participantId &&
                        isHost &&
                        !isSameUser && (
                          <div className="absolute right-2 top-12 z-20 w-56 rounded-xl border border-white/10 bg-[#111827] p-3 shadow-xl">
                            <p className="mb-3 text-xs font-semibold">
                              Participant controls
                            </p>

                            <button
                              onClick={() =>
                                handleMuteParticipant(participantId)
                              }
                              disabled={
                                participantActionId === participantId
                              }
                              className="mb-2 flex w-full items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-left text-xs hover:bg-white/10 disabled:opacity-50"
                            >
                              <VolumeX className="h-4 w-4" />
                              Mute participant
                            </button>

                            <button
                              onClick={() =>
                                handleRemoveParticipant(participantId)
                              }
                              disabled={
                                participantActionId === participantId
                              }
                              className="flex w-full items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-left text-xs text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                            >
                              <UserX className="h-4 w-4" />
                              Remove participant
                            </button>
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ERROR MESSAGES */}
          {(screenShareError || participantActionError) && (
            <div className="mt-2 flex shrink-0 items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="flex-1">
                {screenShareError || participantActionError}
              </span>
              <button
                onClick={() => {
                  setScreenShareError("");
                  setParticipantActionError("");
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* MEETING CONTROLS */}
          <div className="relative mt-3 flex shrink-0 items-center justify-center gap-2 border-t border-white/10 pt-3 sm:gap-3">

            {/* MICROPHONE */}
            <button
              onClick={toggleMicrophone}
              disabled={!myPermissions.canUnmute && !isMicEnabled}
              title="Microphone"
              className={`flex h-11 w-11 items-center justify-center rounded-full transition sm:h-12 sm:w-12 ${
                isMicEnabled
                  ? "bg-[#1B2A42] hover:bg-[#263C5D]"
                  : "bg-red-500 hover:bg-red-600"
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              {isMicEnabled ? (
                <Mic className="h-5 w-5" />
              ) : (
                <MicOff className="h-5 w-5" />
              )}
            </button>

            {/* CAMERA */}
            <button
              onClick={toggleCamera}
              disabled={!myPermissions.canEnableVideo && !isCameraEnabled}
              title="Camera"
              className={`flex h-11 w-11 items-center justify-center rounded-full transition sm:h-12 sm:w-12 ${
                isCameraEnabled
                  ? "bg-[#1B2A42] hover:bg-[#263C5D]"
                  : "bg-red-500 hover:bg-red-600"
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              {isCameraEnabled ? (
                <Video className="h-5 w-5" />
              ) : (
                <VideoOff className="h-5 w-5" />
              )}
            </button>

            {/* SCREEN SHARE */}
            <button
              onClick={handleScreenShare}
              disabled={
                screenShareLoading ||
                !myPermissions.canShareScreen
              }
              title="Share screen"
              className={`hidden h-12 w-12 items-center justify-center rounded-full transition sm:flex ${
                isScreenSharing
                  ? "bg-blue-600 hover:bg-blue-500"
                  : "bg-[#1B2A42] hover:bg-[#263C5D]"
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              {screenShareLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <MonitorUp className="h-5 w-5" />
              )}
            </button>

            {/* CHAT */}
            <button
              onClick={() =>
                setActivePanel(activePanel === "chat" ? "" : "chat")
              }
              title="Chat"
              className={`flex h-11 w-11 items-center justify-center rounded-full transition sm:h-12 sm:w-12 ${
                activePanel === "chat"
                  ? "bg-blue-600"
                  : "bg-[#1B2A42] hover:bg-[#263C5D]"
              }`}
            >
              <MessageSquare className="h-5 w-5" />
            </button>

            {/* NOTES */}
            <button
              onClick={() =>
                setActivePanel(activePanel === "notes" ? "" : "notes")
              }
              title="Meeting notes"
              className={`flex h-11 w-11 items-center justify-center rounded-full transition sm:h-12 sm:w-12 ${
                activePanel === "notes"
                  ? "bg-blue-600"
                  : "bg-[#1B2A42] hover:bg-[#263C5D]"
              }`}
            >
              <NotebookPen className="h-5 w-5" />
            </button>

            {/* TRANSCRIPT */}
            <button
              onClick={() => {
                setTranscriptMounted(true);
                setActivePanel(
                  activePanel === "transcript" ? "" : "transcript"
                );
              }}
              title="Live transcript"
              className={`relative flex h-11 w-11 items-center justify-center rounded-full transition sm:h-12 sm:w-12 ${
                activePanel === "transcript"
                  ? "bg-blue-600"
                  : "bg-[#1B2A42] hover:bg-[#263C5D]"
              }`}
            >
              <Captions className="h-5 w-5" />
              {Object.keys(transcriptUsers).length > 0 && (
                <span className="absolute right-1 top-1 h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
              )}
            </button>

            {/* PARTICIPANTS */}
            <button
              onClick={() =>
                setActivePanel(
                  activePanel === "participants"
                    ? ""
                    : "participants"
                )
              }
              title="Participants"
              className={`hidden h-12 w-12 items-center justify-center rounded-full transition sm:flex ${
                activePanel === "participants"
                  ? "bg-blue-600"
                  : "bg-[#1B2A42] hover:bg-[#263C5D]"
              }`}
            >
              <Users className="h-5 w-5" />
            </button>

            {/* RAISE HAND */}
            <button
              onClick={handleToggleHand}
              title="Raise hand"
              className={`flex h-11 w-11 items-center justify-center rounded-full transition sm:h-12 sm:w-12 ${
                handRaised
                  ? "bg-yellow-500 text-black"
                  : "bg-[#1B2A42] hover:bg-[#263C5D]"
              }`}
            >
              <Hand className="h-5 w-5" />
            </button>

            {/* LEAVE / END */}
            <button
              onClick={isHost ? handleEndMeeting : handleLeaveMeeting}
              disabled={leaving}
              title={isHost ? "End meeting" : "Leave meeting"}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-red-600 transition hover:bg-red-700 disabled:opacity-50 sm:h-12 sm:w-12"
            >
              {leaving ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <PhoneOff className="h-5 w-5" />
              )}
            </button>
          </div>

          <p className="mt-2 shrink-0 text-center text-[10px] text-slate-500">
            {isHost ? "You are the meeting host" : "Meeting in progress"}
          </p>
        </section>

        {/* SIDE PANEL */}
        {/* Late joiner ke liye ab tak ki baatein */}
        <LateJoinerBanner meetingId={meetingId} />

        <AnimatePresence>
          {activePanel && activePanel !== "transcript" && (
            <>
              {/* MOBILE BACKDROP */}
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setActivePanel("")}
                className="fixed inset-0 z-30 bg-black/60 sm:hidden"
                aria-label="Close panel"
              />

              <motion.aside
                initial={{ x: 350, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 350, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed bottom-0 right-0 top-0 z-40 flex w-[min(90vw,380px)] flex-col border-l border-white/10 bg-[#101827] shadow-2xl sm:relative sm:z-10 sm:w-[350px]"
              >

                {/* PANEL HEADER */}
                <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
                  <h2 className="text-sm font-semibold">
                    {activePanel === "chat"
                      ? "Meeting chat"
                      : activePanel === "notes"
                        ? "Meeting notes"
                        : "Participants"}
                  </h2>

                  <button
                    onClick={() => setActivePanel("")}
                    className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* CHAT PANEL */}
                {activePanel === "chat" && (
                  <>
                    <div
                      ref={messageListRef}
                      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4"
                    >
                      {hasMoreMessages && (
                        <button
                          onClick={loadOlderMessages}
                          disabled={loadingOlderMessages}
                          className="mx-auto rounded-lg bg-white/5 px-3 py-2 text-xs text-blue-300 hover:bg-white/10 disabled:opacity-50"
                        >
                          {loadingOlderMessages
                            ? "Loading..."
                            : "Load older messages"}
                        </button>
                      )}

                      {messages.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center text-center">
                          <MessageSquare className="h-9 w-9 text-slate-600" />
                          <p className="mt-3 text-sm text-slate-400">
                            No messages yet
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Start the conversation.
                          </p>
                        </div>
                      ) : (
                        messages.map((item) => {
                          const sender = getMessageSender(item);
                          const mine = isMyMessage(item);
                          const messageId = getId(item);

                          return (
                            <div
                              key={messageId}
                              className={`flex flex-col ${
                                mine ? "items-end" : "items-start"
                              }`}
                            >
                              <div className="mb-1 flex items-center gap-2 text-[10px] text-slate-500">
                                <span>
                                  {mine
                                    ? "You"
                                    : sender.name || "Participant"}
                                </span>
                                <span>{getMessageTime(item)}</span>
                              </div>

                              <div
                                className={`max-w-[90%] rounded-2xl px-3 py-2.5 text-sm ${
                                  mine
                                    ? "rounded-br-sm bg-blue-600 text-white"
                                    : "rounded-bl-sm bg-white/5 text-slate-200"
                                }`}
                              >
                                {item.replyTo && (
                                  <div className="mb-2 rounded-lg border-l-2 border-blue-300 bg-black/10 px-2 py-1 text-[10px] opacity-80">
                                    Reply to previous message
                                  </div>
                                )}

                                {editingMessageId === messageId ? (
                                  <div className="min-w-[170px]">
                                    <textarea
                                      value={editContent}
                                      onChange={(event) =>
                                        setEditContent(event.target.value)
                                      }
                                      className="w-full resize-none rounded-lg bg-black/20 p-2 text-xs outline-none"
                                      rows={3}
                                    />

                                    <div className="mt-2 flex justify-end gap-2">
                                      <button
                                        onClick={() => {
                                          setEditingMessageId(null);
                                          setEditContent("");
                                        }}
                                        className="text-xs"
                                      >
                                        Cancel
                                      </button>

                                      <button
                                        onClick={() =>
                                          handleEditMessage(messageId)
                                        }
                                        className="text-xs font-semibold"
                                      >
                                        Save
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="whitespace-pre-wrap break-words">
                                    {getMessageContent(item)}
                                  </p>
                                )}
                              </div>

                              <div className="mt-1 flex items-center gap-2">
                                <button
                                  onClick={() => setReplyingTo(item)}
                                  className="rounded-md p-1 text-slate-500 hover:bg-white/10 hover:text-white"
                                  title="Reply"
                                >
                                  <Reply className="h-3.5 w-3.5" />
                                </button>

                                {mine && (
                                  <>
                                    <button
                                      onClick={() => {
                                        setEditingMessageId(messageId);
                                        setEditContent(
                                          getMessageContent(item)
                                        );
                                      }}
                                      className="rounded-md p-1 text-slate-500 hover:bg-white/10 hover:text-white"
                                      title="Edit"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>

                                    <button
                                      onClick={() =>
                                        handleDeleteMessage(messageId)
                                      }
                                      className="rounded-md p-1 text-slate-500 hover:bg-red-500/10 hover:text-red-400"
                                      title="Delete"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}

                      {typingUsers.length > 0 && (
                        <p className="text-xs text-blue-300">
                          {typingUsers
                            .map((item) => item.name || "Someone")
                            .join(", ")}{" "}
                          typing...
                        </p>
                      )}

                      <div ref={chatEndRef} />
                    </div>

                    {/* REPLY PREVIEW */}
                    {replyingTo && (
                      <div className="mx-3 mb-2 flex items-center justify-between rounded-xl bg-white/5 p-3">
                        <div className="min-w-0">
                          <p className="text-[10px] text-blue-300">
                            Replying to{" "}
                            {getMessageSender(replyingTo).name || "message"}
                          </p>
                          <p className="truncate text-xs text-slate-400">
                            {getMessageContent(replyingTo)}
                          </p>
                        </div>

                        <button
                          onClick={() => setReplyingTo(null)}
                          className="ml-2 text-slate-400 hover:text-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}

                    {/* CHAT INPUT */}
                    <form
                      onSubmit={handleSendMessage}
                      className="flex shrink-0 items-center gap-2 border-t border-white/10 p-3"
                    >
                      <input
                        value={message}
                        onChange={(event) =>
                          handleMessageInput(event.target.value)
                        }
                        disabled={chatDisabled}
                        placeholder={
                          chatDisabled
                            ? "Chat is disabled"
                            : "Write a message..."
                        }
                        className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-blue-500 disabled:opacity-50"
                      />

                      <button
                        type="submit"
                        disabled={
                          sendingMessage ||
                          !message.trim() ||
                          chatDisabled
                        }
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 transition hover:bg-blue-500 disabled:opacity-40"
                      >
                        {sendingMessage ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                      </button>
                    </form>
                  </>
                )}

                {/* PARTICIPANTS PANEL */}
                {activePanel === "notes" && (
                  <MeetingNotesPanel meetingId={meetingId} isHost={isHost} />
                )}

                {activePanel === "participants" && (
                  <div className="min-h-0 flex-1 overflow-y-auto p-4">

                    <div className="mb-4 flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        In this meeting
                      </span>

                      <span className="rounded-lg bg-white/5 px-2 py-1 text-xs">
                        {participantRecords.length}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {participantRecords.map((item) => {
                        const person = item.user || item;
                        const participantId = getId(person);
                        const isCurrentUser =
                          participantId === currentUserId;

                        return (
                          <div
                            key={participantId}
                            className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.03] p-3"
                          >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B355F] text-sm font-semibold text-blue-200">
                              {getParticipantInitial(item)}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-medium">
                                {getParticipantName(item)}
                                {isCurrentUser && " (You)"}
                              </p>

                              <p className="mt-1 text-[10px] text-slate-500">
                                {item.role === "host"
                                  ? "Host"
                                  : item.role === "co-host"
                                    ? "Co-host"
                                    : "Participant"}
                              </p>
                            </div>

                            <div className="flex items-center gap-1">
                              {item.isHandRaised && (
                                <Hand className="h-4 w-4 text-yellow-300" />
                              )}

                              {item.isMuted && (
                                <MicOff className="h-4 w-4 text-red-400" />
                              )}

                              {isHost && !isCurrentUser && (
                                <button
                                  onClick={() =>
                                    setPermissionPanelId(
                                      permissionPanelId === participantId
                                        ? ""
                                        : participantId
                                    )
                                  }
                                  className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
                                  title="Permissions"
                                >
                                  <Settings2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>

                            {permissionPanelId === participantId &&
                              isHost &&
                              !isCurrentUser && (
                                <div className="absolute" />
                              )}
                          </div>
                        );
                      })}
                    </div>

                    {/* PARTICIPANT PERMISSIONS */}
                    {isHost &&
                      permissionPanelId &&
                      participantRecords.some(
                        (item) =>
                          getId(item.user || item) === permissionPanelId
                      ) && (
                        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                          <h3 className="mb-3 text-xs font-semibold">
                            Participant permissions
                          </h3>

                          {[
                            ["canUnmute", "Allow microphone"],
                            ["canEnableVideo", "Allow camera"],
                            ["canShareScreen", "Allow screen sharing"],
                            ["canSendChat", "Allow chat"],
                          ].map(([permission, label]) => {
                            const target = participantRecords.find(
                              (item) =>
                                getId(item.user || item) ===
                                permissionPanelId
                            );

                            const enabled =
                              target?.permissions?.[permission] !== false;

                            return (
                              <label
                                key={permission}
                                className="flex items-center justify-between gap-3 border-b border-white/5 py-3 last:border-0"
                              >
                                <span className="text-xs text-slate-300">
                                  {label}
                                </span>

                                <input
                                  type="checkbox"
                                  checked={enabled}
                                  disabled={
                                    participantActionId ===
                                    permissionPanelId
                                  }
                                  onChange={(event) =>
                                    handleUpdatePermission(
                                      permissionPanelId,
                                      permission,
                                      event.target.checked
                                    )
                                  }
                                  className="h-4 w-4 accent-blue-500"
                                />
                              </label>
                            );
                          })}
                        </div>
                      )}

                    {/* WAITING ROOM */}
                    {isHost && (
                      <div className="mt-6 border-t border-white/10 pt-4">
                        <div className="mb-3 flex items-center justify-between">
                          <h3 className="text-xs font-semibold">
                            Waiting room
                          </h3>

                          <button
                            onClick={refreshWaitingParticipants}
                            className="text-[10px] text-blue-300 hover:text-blue-200"
                          >
                            Refresh
                          </button>
                        </div>

                        {waitingActionError && (
                          <p className="mb-3 text-xs text-red-300">
                            {waitingActionError}
                          </p>
                        )}

                        {waitingParticipants.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No one is waiting.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {waitingParticipants.map((item) => {
                              const person = item.user || item;
                              const participantId = getId(person);

                              return (
                                <div
                                  key={participantId}
                                  className="rounded-xl bg-white/5 p-3"
                                >
                                  <p className="mb-3 truncate text-xs font-medium">
                                    {getParticipantName(item)}
                                  </p>

                                  <div className="flex gap-2">
                                    <button
                                      onClick={() =>
                                        handleWaitingAction(
                                          participantId,
                                          "admit"
                                        )
                                      }
                                      disabled={
                                        waitingActionId === participantId
                                      }
                                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-blue-600 px-2 py-2 text-xs hover:bg-blue-500 disabled:opacity-50"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      Admit
                                    </button>

                                    <button
                                      onClick={() =>
                                        handleWaitingAction(
                                          participantId,
                                          "reject"
                                        )
                                      }
                                      disabled={
                                        waitingActionId === participantId
                                      }
                                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-red-500/10 px-2 py-2 text-xs text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                      Reject
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* TRANSCRIPT PANEL (mounted rehta hai, band karne par
            bhi transcript chalta rehta hai) */}
        {transcriptMounted && (
          <div
            className={
              activePanel === "transcript"
                ? "fixed bottom-0 right-0 top-0 z-40 flex w-[min(90vw,380px)] flex-col border-l border-white/10 bg-[#101827] shadow-2xl sm:relative sm:z-10 sm:w-[350px]"
                : "hidden"
            }
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                Live transcript
                {Object.keys(transcriptUsers).length > 0 && (
                  <span className="flex items-center gap-1 text-xs font-medium text-red-300">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                    ON
                  </span>
                )}
              </h2>

              <button
                onClick={() => setActivePanel("")}
                className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <MeetingTranscriptPanel
              meetingId={meetingId}
              onStatusChange={(active) => {
                setTranscriptUsers((prev) => {
                  const next = { ...prev };

                  if (active) {
                    next[currentUserId] = user?.name || "You";
                  } else {
                    delete next[currentUserId];
                  }

                  return next;
                });
              }}
            />
          </div>
        )}
      </main>
    </div>
  );
}
