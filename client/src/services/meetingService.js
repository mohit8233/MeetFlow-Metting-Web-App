
import api from "@/lib/api";

const meetingService = {
  // Meetings
  getMyMeetings: async () => {
    const { data } = await api.get("/meetings/my-meetings");
    return data;
  },

  getUpcomingMeetings: async () => {
    const { data } = await api.get("/meetings/upcoming");
    return data;
  },

  createMeeting: async (payload) => {
    const { data } = await api.post("/meetings/create", payload);
    return data;
  },

  getMeetingDetails: async (meetingId) => {
    const { data } = await api.get(`/meetings/${meetingId}/details`);
    return data;
  },

  updateMeeting: async (meetingId, payload) => {
    const { data } = await api.patch(`/meetings/${meetingId}`, payload);
    return data;
  },

  cancelMeeting: async (meetingId) => {
    const { data } = await api.patch(`/meetings/${meetingId}/cancel`);
    return data;
  },

  // Invitations
  sendInvitation: async (meetingId, recipientEmail) => {
    const { data } = await api.post("/invitations", {
      meetingId,
      recipientEmail,
    });
    return data;
  },

  getMyInvitations: async () => {
    const { data } = await api.get("/invitations");
    return data;
  },

  respondToInvitation: async (invitationId, status) => {
    const { data } = await api.patch(
      `/invitations/${invitationId}/respond`,
      { status }
    );
    return data;
  },

  // Join meeting using meeting code
  joinMeeting: async (meetingCode) => {
    const { data } = await api.post("/meetings/join", {
      meetingCode,
    });
    return data;
  },

  // Join meeting using meeting ID / invitation link
  joinMeetingById: async (meetingId) => {
    const { data } = await api.post(`/meetings/${meetingId}/join`);
    return data;
  },

  // Get meeting information
  getMeeting: async (meetingId) => {
    const { data } = await api.get(`/meetings/${meetingId}`);
    return data;
  },

  // LiveKit token with unique device identity
getLiveKitToken: async (meetingId, deviceId) => {
  let validDeviceId = deviceId;

  if (
    typeof validDeviceId !== "string" ||
    !/^[A-Za-z0-9_-]{8,100}$/.test(validDeviceId)
  ) {
    if (typeof window === "undefined") {
      throw new Error("Device ID is not available");
    }

    validDeviceId = sessionStorage.getItem(
      "meetflow-livekit-device-id"
    );

    if (
      !validDeviceId ||
      !/^[A-Za-z0-9_-]{8,100}$/.test(validDeviceId)
    ) {
      validDeviceId =
        typeof crypto !== "undefined" &&
        typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `device_${Date.now()}_${Math.random()
              .toString(36)
              .slice(2, 12)}`;

      sessionStorage.setItem(
        "meetflow-livekit-device-id",
        validDeviceId
      );
    }
  }

  const { data } = await api.get(
    `/meetings/${meetingId}/livekit-token?deviceId=${encodeURIComponent(validDeviceId)}`
  );

  return data;
},
  // Participants
  getParticipants: async (meetingId) => {
    const { data } = await api.get(`/participants/${meetingId}`);
    return data;
  },

  // Waiting room
  getWaitingParticipants: async (meetingId) => {
    const { data } = await api.get(
      `/participants/${meetingId}/waiting`
    );
    return data;
  },

  admitParticipant: async (meetingId, participantId) => {
    const { data } = await api.patch(
      `/participants/${meetingId}/${participantId}/admit`
    );
    return data;
  },

  rejectParticipant: async (meetingId, participantId) => {
    const { data } = await api.patch(
      `/participants/${meetingId}/${participantId}/reject`
    );
    return data;
  },

  updateParticipantStatus: async (meetingId, status) => {
    const { data } = await api.patch(
      `/participants/${meetingId}/status`,
      status
    );
    return data;
  },

  leaveMeeting: async (meetingId) => {
    const { data } = await api.patch(
      `/participants/${meetingId}/leave`
    );
    return data;
  },

  muteParticipant: async (meetingId, participantId) => {
    const { data } = await api.patch(
      `/participants/${meetingId}/${participantId}/mute`
    );
    return data;
  },

  removeParticipant: async (meetingId, participantId) => {
    const { data } = await api.delete(
      `/participants/${meetingId}/${participantId}`
    );
    return data;
  },

  updateParticipantPermissions: async (
    meetingId,
    participantId,
    permissions
  ) => {
    const { data } = await api.patch(
      `/participants/${meetingId}/${participantId}/permissions`,
      permissions
    );
    return data;
  },

  // Meeting notes saved with the room
  getMeetingNotes: async (meetingId) => {
    const { data } = await api.get(`/meetings/${meetingId}/notes`);
    return data;
  },

  updateMeetingNotes: async (meetingId, content) => {
    const { data } = await api.put(`/meetings/${meetingId}/notes`, {
      content,
    });
    return data;
  },

  // Live transcript saved with the room
  getMeetingTranscript: async (meetingId) => {
    const { data } = await api.get(`/meetings/${meetingId}/transcript`);
    return data;
  },

  addTranscriptLines: async (meetingId, lines) => {
    const { data } = await api.post(`/meetings/${meetingId}/transcript`, {
      lines,
    });
    return data;
  },

  updateTranscriptStatus: async (meetingId, active) => {
    const { data } = await api.post(
      `/meetings/${meetingId}/transcript/status`,
      { active }
    );
    return data;
  },

  deleteMeetingNotes: async (meetingId) => {
    const { data } = await api.delete(`/meetings/${meetingId}/notes`);
    return data;
  },

  deleteTranscriptLine: async (meetingId, lineId) => {
    const { data } = await api.delete(
      `/meetings/${meetingId}/transcript/${lineId}`
    );
    return data;
  },

  // Late-joiner catch-up (notes + transcript summary list)
  getMeetingCatchup: async (meetingId) => {
    const { data } = await api.get(`/meetings/${meetingId}/catchup`);
    return data;
  },

  // End meeting
  endMeeting: async (meetingId) => {
    const { data } = await api.patch(`/meetings/${meetingId}/end`);
    return data;
  },

  // Chat
  getMessages: async (meetingId, page = 1, limit = 50) => {
    const { data } = await api.get(
      `/messages/${meetingId}?page=${page}&limit=${limit}`
    );
    return data;
  },

  sendMessage: async (meetingId, content) => {
    const { data } = await api.post(
      `/messages/${meetingId}`,
      { content }
    );
    return data;
  },

  replyToMessage: async (meetingId, messageId, content) => {
    const { data } = await api.post(
      `/messages/${meetingId}/${messageId}/reply`,
      { content }
    );
    return data;
  },

  editMessage: async (meetingId, messageId, content) => {
    const { data } = await api.patch(
      `/messages/${meetingId}/${messageId}`,
      { content }
    );
    return data;
  },

  deleteMessage: async (meetingId, messageId) => {
    const { data } = await api.delete(
      `/messages/${meetingId}/${messageId}`
    );
    return data;
  },
};

export default meetingService;
