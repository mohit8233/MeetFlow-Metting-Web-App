
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Users,
  UserPlus,
  Mail,
  Video,
  Clock,
  Check,
  X,
  Trash2,
  Loader2,
  RefreshCw,
  Send,
  UserCheck,
  Wifi,
  WifiOff,
} from "lucide-react";

import api from "@/lib/api";
import contactService from "@/services/contactService";
import { getSocket } from "@/lib/socket";

const tabs = [
  { id: "contacts", label: "My Contacts", icon: Users },
  { id: "discover", label: "Discover People", icon: Search },
  { id: "received", label: "Received", icon: UserPlus },
  { id: "sent", label: "Sent Requests", icon: Send },
];

export default function ContactsPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState("contacts");
  const [contacts, setContacts] = useState([]);
  const [received, setReceived] = useState([]);
  const [sent, setSent] = useState([]);
  const [users, setUsers] = useState([]);

  const [onlineUsers, setOnlineUsers] = useState(() => new Set());

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(null);

  // Load contacts and requests
  const loadContacts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [contactsResponse, requestsResponse] = await Promise.all([
        contactService.getContacts(),
        contactService.getRequests(),
      ]);

      setContacts(contactsResponse.contacts || []);
      setReceived(requestsResponse.received || []);
      setSent(requestsResponse.sent || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load contacts."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const tabParam = new URLSearchParams(window.location.search).get("tab");
      if (tabParam && ["contacts", "discover", "received", "sent"].includes(tabParam)) {
        setActiveTab(tabParam);
      }
    }
    loadContacts();
  }, [loadContacts]);

  // Socket.IO real-time presence & contact events
  useEffect(() => {
    let socket;

    try {
      socket = getSocket();
    } catch (err) {
      console.error("Socket authentication error:", err.message);
      return;
    }

    if (!socket) return;

    const handlePresenceInitial = (items = []) => {
      if (!Array.isArray(items)) return;
      const onlineIds = items
        .filter((item) => item?.status === "online" && item?.userId)
        .map((item) => String(item.userId));
      setOnlineUsers(new Set(onlineIds));
    };

    const handlePresenceUpdate = ({ userId, status }) => {
      if (!userId) return;

      setOnlineUsers((previous) => {
        const updated = new Set(previous);

        if (status === "online") {
          updated.add(String(userId));
        } else {
          updated.delete(String(userId));
        }

        return updated;
      });
    };

    const handleContactSync = () => {
      loadContacts();
    };

    socket.on("presence:initial", handlePresenceInitial);
    socket.on("presence:update", handlePresenceUpdate);
    socket.on("contact:request-received", handleContactSync);
    socket.on("contact:request-accepted", handleContactSync);
    socket.on("contact:request-rejected", handleContactSync);
    socket.on("contact:request-cancelled", handleContactSync);
    socket.on("contact:removed", handleContactSync);

    if (!socket.connected) {
      socket.connect();
    }

    return () => {
      socket.off("presence:initial", handlePresenceInitial);
      socket.off("presence:update", handlePresenceUpdate);
      socket.off("contact:request-received", handleContactSync);
      socket.off("contact:request-accepted", handleContactSync);
      socket.off("contact:request-rejected", handleContactSync);
      socket.off("contact:request-cancelled", handleContactSync);
      socket.off("contact:removed", handleContactSync);

      // Do not disconnect the shared socket here.
    };
  }, [loadContacts]);

  // Search registered MeetFlow users
  useEffect(() => {
    if (activeTab !== "discover") return;

    const query = search.trim();

    if (query.length < 2) {
      setUsers([]);
      setSearching(false);
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        setError("");

        const { data } = await api.get("/users/search", {
          params: { q: query },
        });

        if (!cancelled) {
  const foundUsers = data.users || [];

  setUsers(foundUsers);

  setOnlineUsers((previous) => {
    const updated = new Set(previous);

    foundUsers.forEach((user) => {
      if (user.isOnline) {
        updated.add(String(user.id));
      } else {
        updated.delete(String(user.id));
      }
    });

    return updated;
  });
}
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message || "User search failed."
          );
          setUsers([]);
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, activeTab]);

  const showNotice = (message) => {
    setNotice(message);
    setTimeout(() => setNotice(""), 2500);
  };

  const isOnline = (userId) =>
    onlineUsers.has(String(userId));

  const getLastSeen = (lastSeen) => {
    if (!lastSeen) return "Offline";

    const date = new Date(lastSeen);

    if (Number.isNaN(date.getTime())) return "Offline";

    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

    if (seconds < 60) return "Last seen just now";

    const minutes = Math.floor(seconds / 60);

    if (minutes < 60) {
      return `Last seen ${minutes} min ago`;
    }

    const hours = Math.floor(minutes / 60);

    if (hours < 24) {
      return `Last seen ${hours} hr ago`;
    }

    const days = Math.floor(hours / 24);

    if (days === 1) return "Last seen yesterday";

    if (days < 7) return `Last seen ${days} days ago`;

    return `Last seen ${date.toLocaleDateString()}`;
  };

  const getUserStatus = (user) => {
    const userId = user.id || user._id || user.userId;

    if (isOnline(userId)) {
      return {
        online: true,
        text: "Online",
      };
    }

    return {
      online: false,
      text: getLastSeen(user.lastSeen),
    };
  };

  const isAlreadyConnected = (userId) =>
    contacts.some(
      (contact) => String(contact.id) === String(userId)
    );

  const hasSentRequest = (userId) =>
    sent.some(
      (request) => String(request.user?._id) === String(userId)
    );

  const hasReceivedRequest = (userId) =>
    received.some(
      (request) => String(request.user?._id) === String(userId)
    );

  const sendRequest = async (userId) => {
    try {
      setActionLoading(userId);
      setError("");

      const response = await contactService.sendRequest(userId);

      showNotice(response.message || "Contact request sent.");

      await loadContacts();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to send contact request."
      );
    } finally {
      setActionLoading("");
    }
  };

  const respondRequest = async (requestId, action) => {
    try {
      setActionLoading(requestId);
      setError("");

      const response = await contactService.respondToRequest(
        requestId,
        action
      );

      showNotice(response.message || "Request updated.");

      await loadContacts();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update request."
      );
    } finally {
      setActionLoading("");
    }
  };

  const cancelRequest = async (requestId) => {
    try {
      setActionLoading(requestId);
      setError("");

      const response = await contactService.cancelRequest(requestId);

      showNotice(response.message || "Contact request cancelled.");

      await loadContacts();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to cancel contact request."
      );
    } finally {
      setActionLoading("");
    }
  };

  const removeContact = async () => {
    if (!confirmRemove) return;

    try {
      setActionLoading(confirmRemove.contactId);
      setError("");

      const response = await contactService.removeContact(
        confirmRemove.contactId
      );

      setConfirmRemove(null);

      showNotice(response.message || "Contact removed.");

      await loadContacts();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to remove contact."
      );
    } finally {
      setActionLoading("");
    }
  };

  const startMeeting = async (user) => {
    try {
      setActionLoading(user.id);

      const { data } = await api.post("/meetings/create", {
        title: `Meeting with ${user.name}`,
        invitedUserIds: [user.id],
      });

      if (!data.success || !data.meeting?._id) {
        throw new Error("Unable to create meeting.");
      }

      router.push(`/meeting/${data.meeting._id}`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to start meeting."
      );

      setActionLoading("");
    }
  };

  const initials = (name = "") =>
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();

  const filteredContacts = useMemo(() => {
    const query = search.toLowerCase().trim();

    return contacts.filter((contact) =>
      `${contact.name} ${contact.email}`
        .toLowerCase()
        .includes(query)
    );
  }, [contacts, search]);

  const activeCount = contacts.length;
  const pendingCount = received.length;

  // Avatar with online indicator
  const renderAvatar = (user) => {
    const userId = user.id || user._id || user.userId;
    const online = isOnline(userId);

    return (
      <div className="relative h-12 w-12 shrink-0">
        {user.avatar ? (
          <img
            src={user.avatar}
            alt={user.name}
            className="h-12 w-12 rounded-2xl object-cover"
          />
        ) : (
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3FA] text-sm font-extrabold text-[#315A9B]">
            {initials(user.name)}
          </div>
        )}

        <span
          className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-[3px] border-white ${
            online ? "bg-green-500" : "bg-gray-400"
          }`}
        />
      </div>
    );
  };

  // Online / Last seen label
  const renderPresence = (user) => {
    const status = getUserStatus(user);

    return (
      <div className="mt-2 flex items-center gap-1.5">
        {status.online ? (
          <Wifi size={13} className="text-green-500" />
        ) : (
          <WifiOff size={13} className="text-gray-400" />
        )}

        <span
          className={`text-xs font-semibold ${
            status.online ? "text-green-600" : "text-gray-400"
          }`}
        >
          {status.text}
        </span>
      </div>
    );
  };

  const renderContactCard = (user, type) => {
    const isBusy =
      actionLoading === user.id ||
      actionLoading === user.contactId ||
      actionLoading === user.requestId;

    return (
      <motion.div
        key={user.contactId || user.requestId || user.id}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-gray-100 bg-white p-4 transition hover:border-[#D5E0F0] hover:shadow-md"
      >
        <div className="flex items-start justify-between">
          {renderAvatar(user)}

          {type === "contact" && (
            <button
              onClick={() =>
                setConfirmRemove({
                  contactId: user.contactId,
                  name: user.name,
                })
              }
              title="Remove contact"
              className="rounded-lg p-2 text-gray-400 transition hover:bg-red-50 hover:text-red-500"
            >
              <Trash2 size={17} />
            </button>
          )}

          {type === "request" && (
            <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
              Pending
            </span>
          )}
        </div>

        <h3 className="mt-4 break-words font-bold">
          {user.name}
        </h3>

        <p className="mt-1 flex min-w-0 items-center gap-1.5 break-all text-xs text-gray-500">
          <Mail size={13} className="shrink-0" />
          {user.email}
        </p>

        {renderPresence(user)}

        <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
          {type === "contact" && (
            <>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-gray-500">
                <UserCheck size={14} />
                Connected
              </span>

              <button
                disabled={isBusy}
                onClick={() => startMeeting(user)}
                className="flex items-center gap-2 rounded-lg bg-[#142B55] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#203D70] disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Video size={14} />
                )}
                Meet
              </button>
            </>
          )}

          {type === "received" && (
            <div className="flex w-full gap-2">
              <button
                disabled={isBusy}
                onClick={() =>
                  respondRequest(user.requestId, "accepted")
                }
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#142B55] px-3 py-2 text-xs font-bold text-white hover:bg-[#203D70] disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Check size={14} />
                )}
                Accept
              </button>

              <button
                disabled={isBusy}
                onClick={() =>
                  respondRequest(user.requestId, "rejected")
                }
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gray-100 px-3 py-2 text-xs font-bold text-gray-600 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
              >
                <X size={14} />
                Reject
              </button>
            </div>
          )}

          {type === "sent" && (
            <div className="flex w-full items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-600">
                <Clock size={14} />
                Waiting for response
              </span>

              <button
                disabled={isBusy}
                onClick={() => cancelRequest(user.requestId)}
                className="flex items-center gap-1 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-600 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <X size={13} />
                )}
                Cancel
              </button>
            </div>
          )}
        </div>
      </motion.div>
    );
  };

  return (
    <main className="min-h-screen bg-[#F5F7FB] px-4 py-6 text-[#101522] sm:px-6 lg:px-9 lg:py-9">
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-center"
        >
          <div>
            <p className="mb-2 text-sm font-semibold text-[#315A9B]">
              YOUR NETWORK
            </p>

            <h1 className="text-3xl font-extrabold sm:text-4xl">
              Contacts
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Build your network and connect through meetings.
            </p>
          </div>

          <button
            onClick={loadContacts}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#142B55] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/10 transition hover:bg-[#203D70] disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </motion.div>

        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[
            { label: "My Contacts", value: activeCount, icon: Users },
            { label: "Received Requests", value: pendingCount, icon: UserPlus },
            { label: "Sent Requests", value: sent.length, icon: Send },
          ].map((item, index) => {
            const Icon = item.icon;

            return (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.08 }}
                className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">
                      {item.label}
                    </p>

                    <h2 className="mt-2 text-2xl font-extrabold">
                      {item.value}
                    </h2>
                  </div>

                  <div className="rounded-xl bg-[#EEF3FA] p-3 text-[#315A9B]">
                    <Icon size={21} />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex flex-wrap gap-2 border-b border-gray-100 p-4 sm:p-5">
            {tabs.map((tab) => {
              const Icon = tab.icon;

              const count =
                tab.id === "received"
                  ? received.length
                  : tab.id === "sent"
                    ? sent.length
                    : null;

              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSearch("");
                    setError("");
                  }}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition sm:px-4 ${
                    activeTab === tab.id
                      ? "bg-[#142B55] text-white"
                      : "bg-[#F3F5F9] text-gray-600 hover:bg-[#E9EEF6]"
                  }`}
                >
                  <Icon size={16} />
                  {tab.label}

                  {count > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        activeTab === tab.id
                          ? "bg-white/20 text-white"
                          : "bg-[#DCE6F5] text-[#142B55]"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-5 sm:p-6 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-xl font-bold">
                {tabs.find((tab) => tab.id === activeTab)?.label}
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                {activeTab === "contacts" &&
                  "People you have connected with."}
                {activeTab === "discover" &&
                  "Find registered MeetFlow users."}
                {activeTab === "received" &&
                  "Review incoming contact requests."}
                {activeTab === "sent" &&
                  "Requests waiting for a response."}
              </p>
            </div>

            {(activeTab === "contacts" ||
              activeTab === "discover") && (
              <div className="relative w-full lg:max-w-sm">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    activeTab === "discover"
                      ? "Search name or email..."
                      : "Search my contacts..."
                  }
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFD] py-3 pl-10 pr-4 text-sm outline-none focus:border-[#315A9B]"
                />
              </div>
            )}
          </div>

          {error && (
            <div className="mx-5 mt-5 flex items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-600 sm:mx-6">
              <span>{error}</span>

              <button onClick={() => setError("")}>
                <X size={17} />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
            {loading && activeTab !== "discover" ? (
              <div className="col-span-full py-16 text-center">
                <Loader2
                  size={30}
                  className="mx-auto mb-3 animate-spin text-[#315A9B]"
                />

                <p className="text-sm text-gray-500">
                  Loading your network...
                </p>
              </div>
            ) : activeTab === "contacts" ? (
              filteredContacts.length ? (
                filteredContacts.map((user) =>
                  renderContactCard(user, "contact")
                )
              ) : (
                <EmptyState
                  icon={Users}
                  title="No contacts yet"
                  description="Discover people and send your first contact request."
                  action="Discover People"
                  onClick={() => setActiveTab("discover")}
                />
              )
            ) : activeTab === "discover" ? (
              searching ? (
                <div className="col-span-full py-16 text-center">
                  <Loader2
                    size={30}
                    className="mx-auto mb-3 animate-spin text-[#315A9B]"
                  />

                  <p className="text-sm text-gray-500">
                    Searching users...
                  </p>
                </div>
              ) : search.trim().length < 2 ? (
                <EmptyState
                  icon={Search}
                  title="Discover your network"
                  description="Enter at least 2 characters to find registered users."
                />
              ) : users.length ? (
                users.map((user) => {
                  const connected = isAlreadyConnected(user.id);
                  const requested = hasSentRequest(user.id);
                  const incoming = hasReceivedRequest(user.id);
                  const isBusy = actionLoading === user.id;

                  return (
                    <motion.div
                      key={user.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-2xl border border-gray-100 bg-white p-4 transition hover:border-[#D5E0F0] hover:shadow-md"
                    >
                      <div className="flex items-start justify-between">
                        {renderAvatar(user)}

                        <span className="rounded-lg bg-[#EEF3FA] px-2.5 py-1 text-xs font-semibold text-[#315A9B]">
                          MeetFlow User
                        </span>
                      </div>

                      <h3 className="mt-4 break-words font-bold">
                        {user.name}
                      </h3>

                      <p className="mt-1 break-all text-xs text-gray-500">
                        {user.email}
                      </p>

                      {renderPresence(user)}

                      <div className="mt-4 border-t border-gray-100 pt-4">
                        {connected ? (
                          <span className="flex items-center gap-2 text-xs font-semibold text-green-600">
                            <Check size={15} />
                            Already connected
                          </span>
                        ) : requested ? (
                          <span className="flex items-center gap-2 text-xs font-semibold text-amber-600">
                            <Clock size={15} />
                            Request sent
                          </span>
                        ) : incoming ? (
                          <button
                            onClick={() => setActiveTab("received")}
                            className="w-full rounded-lg bg-[#142B55] py-2.5 text-xs font-bold text-white"
                          >
                            Respond to request
                          </button>
                        ) : (
                          <button
                            disabled={isBusy}
                            onClick={() => sendRequest(user.id)}
                            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#142B55] py-2.5 text-xs font-bold text-white transition hover:bg-[#203D70] disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2
                                size={14}
                                className="animate-spin"
                              />
                            ) : (
                              <UserPlus size={14} />
                            )}
                            Add Contact
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })
              ) : (
                <EmptyState
                  icon={Users}
                  title="No users found"
                  description="Try searching with another name or email."
                />
              )
            ) : activeTab === "received" ? (
              received.length ? (
                received.map((request) =>
                  renderContactCard(
                    {
                      ...request.user,
                      requestId: request.requestId,
                    },
                    "received"
                  )
                )
              ) : (
                <EmptyState
                  icon={UserPlus}
                  title="No incoming requests"
                  description="New contact requests will appear here."
                />
              )
            ) : sent.length ? (
              sent.map((request) =>
                renderContactCard(
                  {
                    ...request.user,
                    requestId: request.requestId,
                  },
                  "sent"
                )
              )
            ) : (
              <EmptyState
                icon={Send}
                title="No sent requests"
                description="Requests you send will appear here."
              />
            )}
          </div>
        </section>

        <p className="mt-5 text-center text-xs text-gray-400">
          MeetFlow · Your people, connected.
        </p>
      </div>

      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#142B55] px-5 py-3 text-sm font-semibold text-white shadow-xl"
          >
            {notice}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmRemove && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#101522]/50 p-4"
            onClick={() => setConfirmRemove(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-500">
                <Trash2 size={22} />
              </div>

              <h3 className="text-lg font-extrabold">
                Remove Contact?
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                Are you sure you want to remove {confirmRemove.name} from your contacts?
              </p>

              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setConfirmRemove(null)}
                  className="flex-1 rounded-xl bg-gray-100 py-3 text-sm font-bold text-gray-600"
                >
                  Cancel
                </button>

                <button
                  disabled={!!actionLoading}
                  onClick={removeContact}
                  className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-bold text-white disabled:opacity-50"
                >
                  {actionLoading ? "Removing..." : "Remove"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  onClick,
}) {
  return (
    <div className="col-span-full py-14 text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EEF3FA] text-[#315A9B]">
        <Icon size={28} />
      </div>

      <h3 className="font-bold">{title}</h3>

      <p className="mx-auto mt-2 max-w-sm text-sm text-gray-500">
        {description}
      </p>

      {action && (
        <button
          onClick={onClick}
          className="mt-5 rounded-xl bg-[#142B55] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#203D70]"
        >
          {action}
        </button>
      )}
    </div>
  );
}
