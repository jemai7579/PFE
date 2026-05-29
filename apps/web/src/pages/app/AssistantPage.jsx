import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, Camera, Eraser, ImageUp, SendHorizontal, Settings, UserRoundPlus, Users } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { StatusBanner } from "../../components/StatusBanner";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../lib/api";
import { buildAssistantPayload } from "../../lib/assistantContext";
import { buildAppUser } from "../../lib/mockAppData";

const STORAGE_KEY = "pixroom-assistant-thread";
const quickActions = [
  { icon: Camera, label: "Create a room", prompt: "Create a private room for my birthday." },
  { icon: Users, label: "Invite friends", prompt: "How can I invite friends to my room?" },
  { icon: UserRoundPlus, label: "Find a photographer", prompt: "Find a photographer in Tunis." },
  { icon: ImageUp, label: "Explain photo upload", prompt: "How can I upload photos?" },
  { icon: Settings, label: "Open account settings", prompt: "Where can I change my profile?" },
];

function createMessage(role, content) {
  return { id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, role, content };
}

function readMessages() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AssistantPage() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const appUser = useMemo(() => buildAppUser(user), [user]);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState(readMessages);
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [accessRequest, setAccessRequest] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  useEffect(() => {
    let ignore = false;

    if (appUser.canUseAssistant || !token) {
      return undefined;
    }

    api.accountType
      .myRequest(token)
      .then((data) => {
        if (!ignore) {
          setAccessRequest(data.request || null);
        }
      })
      .catch(() => {
        if (!ignore) {
          setAccessRequest(null);
        }
      });

    return () => {
      ignore = true;
    };
  }, [appUser.canUseAssistant, token]);

  async function handleSubmit(event) {
    event?.preventDefault();
    const question = input.trim();
    if (!question || isSending) return;
    setMessages((current) => [...current, createMessage("user", question)]);
    setInput("");
    setError("");
    setIsSending(true);
    try {
      const data = await api.assistant.chat(token, buildAssistantPayload(question, {
        appUser,
        currentPage: "/app/assistant",
        pendingAction,
        user,
      }));
      setPendingAction(data.pendingAction || null);
      if (data.refresh?.length) {
        window.dispatchEvent(new CustomEvent("pixroom:assistant-refresh", { detail: { refresh: data.refresh } }));
      }
      if (data.uiAction?.type === "OPEN_SETTINGS_TAB") {
        navigate("/app/settings", { state: { settingsTab: data.uiAction.tab || "profile" } });
      }
      setMessages((current) => [...current, createMessage("assistant", data.reply)]);
    } catch (chatError) {
      setError(chatError.message);
    } finally {
      setIsSending(false);
    }
  }

  function clearConversation() {
    setMessages([]);
    setPendingAction(null);
    setError("");
    window.localStorage.removeItem(STORAGE_KEY);
  }

  if (!appUser.canUseAssistant) {
    const accessMessage =
      accessRequest?.status === "pending"
        ? "Your account is waiting for admin approval before you can use this feature."
        : accessRequest?.status === "rejected"
          ? "Your Premium or Photographer access request was rejected. You can submit a new request from Account Type."
          : "Assistant access is enabled after a Premium User or Photographer account request is approved.";

    return (
      <div className="mx-auto max-w-4xl rounded-[30px] border border-white/80 bg-white p-6 text-center shadow-sm sm:p-10">
        <Bot className="mx-auto h-10 w-10 text-orange-600" />
        <h2 className="mt-4 text-2xl font-semibold text-slate-950">PixRoom+ Assistant</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-500">{accessMessage}</p>
        <Link className="app-btn-primary mt-6 px-5 text-sm" to="/app/account-type">Request access</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <section className="rounded-[30px] border border-white/80 bg-white/90 p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">PixRoom+ Assistant</h2>
              <span className="rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">PixRoom+ only</span>
            </div>
            <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-500 sm:text-base">Your smart assistant for rooms, photos, invitations, photographers, bookings, and settings.</p>
          </div>
          <button className="app-btn-secondary h-11 px-4 text-sm" onClick={clearConversation} type="button">
            <Eraser className="h-4 w-4" /> Clear chat
          </button>
        </div>
      </section>

      <div className="flex gap-3 overflow-x-auto pb-2 xl:grid xl:grid-cols-5 xl:overflow-visible">
        {quickActions.map(({ icon: Icon, label, prompt }) => (
          <button className="min-w-[190px] rounded-[22px] border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-orange-200 hover:bg-orange-50/40 xl:min-w-0" key={label} onClick={() => setInput(prompt)} type="button">
            <Icon className="h-5 w-5 text-orange-600" />
            <p className="mt-3 text-sm font-semibold text-slate-950">{label}</p>
          </button>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_290px]">
        <section className="flex min-h-[62dvh] flex-col overflow-hidden rounded-[30px] border border-white/80 bg-white/92 shadow-[0_22px_55px_rgba(15,23,42,0.06)]">
          <StatusBanner type="error">{error}</StatusBanner>
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {!messages.length ? (
              <div className="flex min-h-72 flex-col items-center justify-center text-center">
                <Bot className="h-11 w-11 text-orange-500" />
                <h3 className="mt-4 text-xl font-semibold text-slate-950">How can I help with PixRoom+?</h3>
                <p className="mt-2 max-w-lg text-sm leading-7 text-slate-500">Ask about creating rooms, sharing photos, invitations, photographers, bookings, or your account settings.</p>
              </div>
            ) : null}
            {messages.map((message) => (
              <div className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`} key={message.id}>
                <div className={message.role === "user" ? "max-w-[86%] rounded-[22px] rounded-br-md bg-slate-950 px-4 py-3 text-sm leading-6 text-white sm:max-w-[74%]" : "max-w-[92%] rounded-[22px] rounded-bl-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700 sm:max-w-[78%]"}>
                  {message.content}
                </div>
              </div>
            ))}
            {isSending ? (
              <div className="flex justify-start">
                <div className="rounded-[22px] rounded-bl-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                  <span className="animate-pulse">Thinking...</span>
                </div>
              </div>
            ) : null}
            <div ref={endRef} />
          </div>
          <form className="sticky bottom-0 border-t border-slate-100 bg-white/96 p-3 backdrop-blur sm:p-4" onSubmit={handleSubmit}>
            <div className="flex items-end gap-2 rounded-[22px] border border-slate-200 bg-slate-50 p-2 focus-within:border-orange-300 focus-within:bg-white">
              <textarea
                className="min-h-12 max-h-32 flex-1 resize-none bg-transparent px-3 py-3 text-sm outline-none"
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    handleSubmit(event);
                  }
                }}
                placeholder="Ask about rooms, photos, invitations, bookings, or settings..."
                rows={1}
                value={input}
              />
              <button aria-label="Send message" className="app-btn-primary h-12 w-12 shrink-0 p-0" disabled={!input.trim() || isSending} type="submit">
                <SendHorizontal className="h-4 w-4" />
              </button>
            </div>
            <p className="px-2 pt-2 text-xs text-slate-400">Enter to send. Shift+Enter for a new line.</p>
          </form>
        </section>

        <aside className="hidden rounded-[28px] border border-white/80 bg-white/88 p-5 shadow-sm xl:block">
          <h3 className="text-lg font-semibold text-slate-950">What I can help with</h3>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600">
            {["Rooms and invitations", "Photo uploads and downloads", "Friends and guests", "Photographers and bookings", "Account and security settings"].map((item) => <li className="rounded-xl bg-slate-50 px-3 py-2" key={item}>{item}</li>)}
          </ul>
          <p className="mt-5 rounded-2xl border border-orange-100 bg-orange-50 px-4 py-3 text-sm leading-6 text-orange-800">I cannot answer unrelated questions outside PixRoom+.</p>
        </aside>
      </div>
    </div>
  );
}
