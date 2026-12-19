
import api from "@/lib/api";

const contactService = {
  // Get accepted contacts
  getContacts: async () => {
    const { data } = await api.get("/contacts");
    return data;
  },

  // Get sent and received requests
  getRequests: async () => {
    const { data } = await api.get("/contacts/requests");
    return data;
  },

  // Send contact request
  sendRequest: async (userId) => {
    const { data } = await api.post("/contacts/request", { userId });
    return data;
  },

  // Accept or reject request
  respondToRequest: async (requestId, action) => {
    const { data } = await api.patch(
      `/contacts/request/${requestId}`,
      { action }
    );
    return data;
  },

  // Cancel outgoing request
  cancelRequest: async (requestId) => {
    const { data } = await api.delete(`/contacts/request/${requestId}`);
    return data;
  },

  // Remove contact
  removeContact: async (contactId) => {
    const { data } = await api.delete(`/contacts/${contactId}`);
    return data;
  },
};

export default contactService;
