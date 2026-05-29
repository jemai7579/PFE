import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { RoomCard } from "../../components/RoomCard";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../lib/api";

export function RoomsPage() {
  const { token } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [joinCode, setJoinCode] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRooms = useCallback(async () => {
    try {
      const data = await api.rooms.list(token);
      setRooms(data.rooms);
      setError("");
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  async function handleJoin(event) {
    event.preventDefault();
    const code = joinCode.trim();

    if (!code) {
      setError("Enter a room code to join.");
      return;
    }

    try {
      setIsJoining(true);
      setError("");
      const data = await api.rooms.join(token, code);
      navigate(`/app/rooms/${data.roomId}`);
    } catch (joinError) {
      setError(joinError.message);
    } finally {
      setIsJoining(false);
    }
  }

  useEffect(() => {
    function handleAssistantRefresh(event) {
      if (event.detail?.refresh?.includes("rooms")) {
        loadRooms();
      }
    }

    window.addEventListener("pixroom:assistant-refresh", handleAssistantRefresh);
    return () => window.removeEventListener("pixroom:assistant-refresh", handleAssistantRefresh);
  }, [loadRooms]);

  if (isLoading) {
    return <div className="page-state">Loading rooms...</div>;
  }

  const isPhotographerView = location.pathname.startsWith("/app/client-rooms");

  return (
    <div className="space-y-6 lg:space-y-8">
      <section className="rounded-[36px] border border-white/80 bg-[linear-gradient(135deg,#fffaf5_0%,#ffffff_42%,#f4fbff_100%)] p-6 shadow-[0_24px_60px_rgba(15,23,42,0.06)] sm:p-8">
        <h2 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-[2.7rem]">
          {isPhotographerView ? "Client rooms" : "My rooms"}
        </h2>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
          {isPhotographerView
            ? "Open a room to deliver final photos, invite the client, or follow the gallery."
            : "Every room keeps your people, behind-the-scenes photos, and final gallery in one place."}
        </p>
        <Link className="app-btn-primary mt-6 inline-flex h-12 w-full items-center justify-center px-5 text-sm sm:w-auto" to="/app/create-room">
          Create room
        </Link>
      </section>

      <form
        className="flex flex-col gap-3 rounded-[28px] border border-white/80 bg-white/90 p-5 shadow-[0_14px_35px_rgba(15,23,42,0.05)] sm:flex-row sm:items-end"
        onSubmit={handleJoin}
      >
        <label className="min-w-0 flex-1">
          <span className="mb-2 block text-sm font-medium text-slate-700">Join a room by code</span>
          <input
            className="app-field uppercase"
            maxLength="12"
            onChange={(event) => setJoinCode(event.target.value)}
            placeholder="Enter invite code"
            value={joinCode}
          />
        </label>
        <button className="app-btn-secondary h-12 w-full px-5 text-sm sm:w-auto" disabled={isJoining} type="submit">
          {isJoining ? "Joining..." : "Join room"}
        </button>
      </form>

      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {rooms.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rooms.map((room) => (
            <RoomCard key={room.id} room={room} />
          ))}
        </div>
      ) : (
        <div className="rounded-[32px] border border-dashed border-slate-200 bg-slate-50/90 px-6 py-10 text-center">
          <h3 className="text-xl font-semibold text-slate-950">No rooms yet</h3>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Create your first room and invite your friends in less than one minute.
          </p>
          <Link className="app-btn-primary mt-5 inline-flex h-11 items-center justify-center px-4 text-sm" to="/app/create-room">
            Create your first room
          </Link>
        </div>
      )}
    </div>
  );
}
