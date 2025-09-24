"use client";

import React, { useEffect, useRef, useState } from "react";

type Reminder = {
  id: number;
  title: string;
  datetimeISO: string; // stored as ISO string
  note?: string;
  done: boolean;
};

export default function ReminderApp() {
  const [title, setTitle] = useState("");
  const [datetime, setDatetime] = useState(""); // value for <input type="datetime-local">
  const [note, setNote] = useState("");
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Keep track of timeouts so we can clear them on updates/unmount
  const timeoutsRef = useRef<Record<number, number>>({});

  // load from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem("reminders_v1");
      if (raw) {
        const parsed: Reminder[] = JSON.parse(raw);
        setReminders(parsed);
      }
    } catch {
      // ignore parse errors
    }
  }, []);

  // persist + schedule notifications whenever reminders change
  useEffect(() => {
    // persist
    try {
      localStorage.setItem("reminders_v1", JSON.stringify(reminders));
    } catch {
      // ignore
    }

    // clear previous timeouts
    Object.values(timeoutsRef.current).forEach((to) => {
      window.clearTimeout(to);
    });
    timeoutsRef.current = {};

    // schedule new timeouts for upcoming (not done) reminders
    const MAX_TIMEOUT = 2147483647; // max safe setTimeout (~24.8 days)
    reminders.forEach((r) => {
      if (r.done) return;
      const ms = new Date(r.datetimeISO).getTime() - Date.now();
      if (ms > 0 && ms <= MAX_TIMEOUT) {
        const id = window.setTimeout(() => {
          // show alert and mark as done (only if still present)
          alert(`Reminder: ${r.title}\n${r.note ?? ""}`);
          setReminders((prev) =>
            prev.map((p) => (p.id === r.id ? { ...p, done: true } : p))
          );
        }, ms);
        timeoutsRef.current[r.id] = id;
      }
    });

    // cleanup on unmount
    return () => {
      Object.values(timeoutsRef.current).forEach((to) => {
        window.clearTimeout(to);
      });
      timeoutsRef.current = {};
    };
  }, [reminders]);

  const resetForm = () => {
    setTitle("");
    setDatetime("");
    setNote("");
    setEditingId(null);
  };

  // convert ISO string to datetime-local input value "YYYY-MM-DDTHH:mm"
  const toInputDatetime = (iso: string) => {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    const YYYY = d.getFullYear();
    const MM = pad(d.getMonth() + 1);
    const DD = pad(d.getDate());
    const hh = pad(d.getHours());
    const mm = pad(d.getMinutes());
    return `${YYYY}-${MM}-${DD}T${hh}:${mm}`;
  };

  const handleAddOrUpdate = () => {
    if (!title.trim() || !datetime) {
      // simple validation
      return;
    }

    const iso = new Date(datetime).toISOString();

    if (editingId === null) {
      const newReminder: Reminder = {
        id: Date.now(),
        title: title.trim(),
        datetimeISO: iso,
        note: note.trim() || undefined,
        done: false,
      };
      setReminders((prev) => [...prev, newReminder].sort((a,b) => new Date(a.datetimeISO).getTime() - new Date(b.datetimeISO).getTime()));
      resetForm();
    } else {
      setReminders((prev) =>
        prev
          .map((r) =>
            r.id === editingId
              ? { ...r, title: title.trim(), datetimeISO: iso, note: note.trim() || undefined }
              : r
          )
          .sort((a,b) => new Date(a.datetimeISO).getTime() - new Date(b.datetimeISO).getTime())
      );
      resetForm();
    }
  };

  const handleEdit = (id: number) => {
    const r = reminders.find((x) => x.id === id);
    if (!r) return;
    setEditingId(r.id);
    setTitle(r.title);
    setDatetime(toInputDatetime(r.datetimeISO));
    setNote(r.note ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = (id: number) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const toggleDone = (id: number) => {
    setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, done: !r.done } : r)));
  };

  const clearAll = () => {
    if (!confirm("Are you sure you want to delete all reminders?")) return;
    setReminders([]);
  };

  // split upcoming vs past
  const upcoming = reminders.filter((r) => !r.done && new Date(r.datetimeISO).getTime() >= Date.now()).sort((a,b)=>new Date(a.datetimeISO).getTime()-new Date(b.datetimeISO).getTime());
  const past = reminders.filter((r) => r.done || new Date(r.datetimeISO).getTime() < Date.now()).sort((a,b)=>new Date(b.datetimeISO).getTime()-new Date(a.datetimeISO).getTime());

  return (
    <main
      style={{
        fontFamily: "Inter, Arial, sans-serif",
        background: "#f3f6fb",
        minHeight: "100vh",
        padding: "28px",
      }}
    >
      <section
        style={{
          maxWidth: 900,
          margin: "0 auto 28px",
          background: "white",
          padding: 20,
          borderRadius: 12,
          boxShadow: "0 6px 20px rgba(10,20,40,0.06)",
        }}
      >
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, color: "#0b5cff" }}>
          ⏰ Reminder App
        </h1>
        <p style={{ marginTop: 8, color: "#475569" }}>
          Add reminders with date & time. If this page is open, you'll get an alert when a reminder time arrives.
        </p>

        {/* Form */}
        <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
          <input
            type="text"
            placeholder="Reminder title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: "1px solid #e6eef9" }}
          />

          <div style={{ display: "flex", gap: 10 }}>
            <input
              type="datetime-local"
              value={datetime}
              onChange={(e) => setDatetime(e.target.value)}
              style={{ padding: 10, borderRadius: 8, border: "1px solid #e6eef9", flex: 1 }}
            />
            <button
              onClick={handleAddOrUpdate}
              style={{
                padding: "10px 14px",
                borderRadius: 8,
                background: "#0b5cff",
                color: "white",
                border: "none",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {editingId === null ? "Add Reminder" : "Update Reminder"}
            </button>
            {editingId !== null && (
              <button
                onClick={resetForm}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  background: "#6b7280",
                  color: "white",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            )}
          </div>

          <textarea
            placeholder="Optional note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: "1px solid #e6eef9", minHeight: 80 }}
          />
        </div>
      </section>

      <section style={{ maxWidth: 900, margin: "0 auto", display: "grid", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontSize: 20, color: "#0b5cff" }}>Upcoming Reminders</h2>
          <div style={{ color: "#475569" }}>{upcoming.length} upcoming</div>
        </div>

        {upcoming.length === 0 ? (
          <div style={{ padding: 16, background: "white", borderRadius: 8, color: "#6b7280" }}>
            No upcoming reminders.
          </div>
        ) : (
          upcoming.map((r) => (
            <div
              key={r.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                background: "white",
                padding: 12,
                borderRadius: 8,
                border: "1px solid #e6eef9",
                gap: 12,
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>{r.title}</div>
                <div style={{ color: "#475569", fontSize: 13 }}>{new Date(r.datetimeISO).toLocaleString()}</div>
                {r.note && <div style={{ marginTop: 6, color: "#6b7280" }}>{r.note}</div>}
              </div>

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => toggleDone(r.id)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: "#10b981",
                    color: "white",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  Mark Done
                </button>
                <button
                  onClick={() => handleEdit(r.id)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: "#f59e0b",
                    color: "white",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(r.id)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: "#ef4444",
                    color: "white",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
          <h2 style={{ margin: 0, fontSize: 20, color: "#0b5cff" }}>Past / Completed</h2>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={clearAll}
              style={{
                padding: "8px 10px",
                borderRadius: 8,
                background: "#ef4444",
                color: "white",
                border: "none",
                cursor: "pointer",
              }}
            >
              Clear All
            </button>
          </div>
        </div>

        {past.length === 0 ? (
          <div style={{ padding: 16, background: "white", borderRadius: 8, color: "#6b7280" }}>
            No past or completed reminders.
          </div>
        ) : (
          past.map((r) => (
            <div
              key={r.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                background: "#f8fafc",
                padding: 12,
                borderRadius: 8,
                border: "1px solid #e6eef9",
                gap: 12,
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, textDecoration: r.done ? "line-through" : undefined }}>{r.title}</div>
                <div style={{ color: "#475569", fontSize: 13 }}>{new Date(r.datetimeISO).toLocaleString()}</div>
                {r.note && <div style={{ marginTop: 6, color: "#6b7280" }}>{r.note}</div>}
              </div>

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => toggleDone(r.id)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: r.done ? "#6b7280" : "#10b981",
                    color: "white",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  {r.done ? "Undo" : "Mark Done"}
                </button>
                <button
                  onClick={() => handleDelete(r.id)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: "#ef4444",
                    color: "white",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </section>
    </main>
  );
}
