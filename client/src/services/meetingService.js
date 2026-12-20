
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
    const { data } = await api.get(
      `/meetings/${meetingId}/livekit-token`,
      {
        params: {
          deviceId,
        },
      }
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
