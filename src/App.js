import React, { useState, useEffect } from "react";

// --- CONFIGURATION ---
const LEAGUE_NAME = "EFOOTBALL CHAMPIONSHIP";
const SUBMIT_PASSWORD = "Allhaildrii"; 
const ADMIN_PASSWORD = "Allhaildrii";  

// ==========================================
// 🔗 YOUR CLOUD KEYS PRE-FILLED:
// ==========================================
const JSONBIN_KEY = "$2a$10$dqVRaHTuqSVBBozzg/5km.44gLRZ2lq.XqS2tur/Idn13qM/MKVEq";
const BIN_ID = "6a29ee23f5f4af5e29db7d57";
// ==========================================

function generateFixtures(players) {
  const n = players.length;
  if (n < 2) return [];
  const list = [...players];
  if (n % 2 !== 0) list.push({ id: "bye", name: "BYE" });
  
  const total = list.length;
  const rounds = total - 1;
  const half = total / 2;
  const fixtures = [];
  const rotate = [...list];

  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < half; i++) {
      const home = rotate[i];
      const away = rotate[total - 1 - i];
      if (home.id !== "bye" && away.id !== "bye") {
        fixtures.push({
          id: `r${r + 1}_${i}`,
          round: r + 1,
          homeId: home.id,
          awayId: away.id,
          homeGoals: null,
          awayGoals: null,
          played: false,
        });
      }
    }
    rotate.splice(1, 0, rotate.pop());
  }

  const awayFixtures = fixtures.map((f) => ({
    ...f,
    id: f.id + "_r",
    round: f.round + rounds,
    homeId: f.awayId,
    awayId: f.homeId,
  }));

  return [...fixtures, ...awayFixtures];
}

function computeStandings(players, fixtures) {
  const stats = {};
  players.forEach((p) => {
    stats[p.id] = { id: p.id, name: p.name, P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, GD: 0, Pts: 0 };
  });

  fixtures
    .filter((f) => f.played)
    .forEach((f) => {
      const h = stats[f.homeId];
      const a = stats[f.awayId];
      if (!h || !a) return;
      
      const hg = parseInt(f.homeGoals);
      const ag = parseInt(f.awayGoals);
      
      h.P++; a.P++;
      h.GF += hg; h.GA += ag;
      a.GF += ag; a.GA += hg;
      
      if (hg > ag) {
        h.W++; h.Pts += 3; a.L++;
      } else if (hg < ag) {
        a.W++; a.Pts += 3; h.L++;
      } else {
        h.D++; h.Pts++; a.D++; a.Pts++;
      }
      h.GD = h.GF - h.GA;
      a.GD = a.GF - a.GA;
    });

  return Object.values(stats).sort((a, b) =>
    b.Pts - a.Pts || b.GD - a.GD || b.GF - a.GF
  );
}

export default function App() {
  const [tab, setTab] = useState("table");
  const [players, setPlayers] = useState([]);
  const [fixtures, setFixtures] = useState([]);
  const [seasonStarted, setSeasonStarted] = useState(false);
  const [loading, setLoading] = useState(true);

  const [submitOpen, setSubmitOpen] = useState(false);
  const [selectedFixture, setSelectedFixture] = useState(null);
  const [submitPwd, setSubmitPwd] = useState("");
  const [hGoals, setHGoals] = useState("");
  const [aGoals, setAGoals] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");

  const [adminOpen, setAdminOpen] = useState(false);
  const [adminPwd, setAdminPwd] = useState("");
  const [adminAuth, setAdminAuth] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [newPlayerName, setNewPlayerName] = useState("");
  const [adminMsg, setAdminMsg] = useState("");

  const fetchCloudData = async () => {
    try {
      const res = await fetch(`https://api.jsonbin.io/v3/b/${BIN_ID}/latest`, {
        headers: { 
          "X-Access-Key": JSONBIN_KEY,
          "X-Bin-Meta": "false"
        }
      });
      if (res.ok) {
        const data = await res.json();
        setPlayers(data.players || []);
        setFixtures(data.fixtures || []);
        setSeasonStarted(data.seasonStarted || false);
      }
    } catch (e) {
      console.error("Cloud fetch failed", e);
    } finally {
      setLoading(false);
    }
  };

  const saveCloudData = async (updatedPlayers, updatedFixtures, updatedStarted) => {
    try {
      await fetch(`https://api.jsonbin.io/v3/b/${BIN_ID}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Access-Key": JSONBIN_KEY
        },
        body: JSON.stringify({
          players: updatedPlayers,
          fixtures: updatedFixtures,
          seasonStarted: updatedStarted
        })
      });
    } catch (e) {
      console.error("Cloud save failed", e);
    }
  };

  useEffect(() => {
    fetchCloudData();
    const interval = setInterval(fetchCloudData, 15000);
    return () => clearInterval(interval);
  }, []);

  const standings = computeStandings(players, fixtures);
  const totalRounds = players.length % 2 === 0 ? players.length - 1 : players.length;
  const totalMatchdays = totalRounds * 2;
  
  let currentMatchday = 1;
  for (let m = 1; m <= totalMatchdays; m++) {
    const roundGames = fixtures.filter(f => f.round === m);
    if (roundGames.length > 0 && roundGames.some(f => !f.played)) {
      currentMatchday = m;
      break;
    }
    if (roundGames.length > 0 && roundGames.every(f => f.played)) {
      currentMatchday = m + 1;
    }
  }

  function playerName(id) {
    return players.find((p) => p.id === id)?.name || "Unknown";
  }

  function startSeason() {
    if (players.length < 3) { setAdminMsg("Need at least 3 players."); return; }
    const newFixtures = generateFixtures(players);
    setFixtures(newFixtures);
    setSeasonStarted(true);
    setAdminMsg("Season live!");
    saveCloudData(players, newFixtures, true);
    setTimeout(() => setAdminOpen(false), 800);
  }

  function resetSeason() {
    setFixtures([]);
    setSeasonStarted(false);
    setAdminMsg("League reset.");
    saveCloudData(players, [], false);
  }

  function addPlayer() {
    if (!newPlayerName.trim()) return;
    if (players.length >= 20) return;
    const p = { id: Date.now().toString(), name: newPlayerName.trim().toUpperCase() };
    const updated = [...players, p];
    setPlayers(updated);
    setNewPlayerName("");
    saveCloudData(updated, fixtures, seasonStarted);
  }

  function removePlayer(id) {
    const updated = players.filter((p) => p.id !== id);
    setPlayers(updated);
    saveCloudData(updated, fixtures, seasonStarted);
  }

  function openSubmit(fix) {
    setSelectedFixture(fix);
    setSubmitPwd(""); setHGoals(""); setAGoals(""); setSubmitError(""); setSubmitSuccess("");
    setSubmitOpen(true);
  }

  function submitResult() {
    if (submitPwd !== SUBMIT_PASSWORD) { setSubmitError("Wrong Password!"); return; }
    if (hGoals === "" || aGoals === "") { setSubmitError("Fill scores."); return; }

    const updatedFixtures = fixtures.map((f) =>
      f.id === selectedFixture.id
        ? { ...f, homeGoals: parseInt(hGoals), awayGoals: parseInt(aGoals), played: true }
        : f
    );
    setFixtures(updatedFixtures);
    setSubmitSuccess("Score saved!");
    saveCloudData(players, updatedFixtures, seasonStarted);
    setTimeout(() => setSubmitOpen(false), 800);
  }

  function adminLogin() {
    if (adminPwd === ADMIN_PASSWORD) setAdminAuth(true);
    else setAdminError("Wrong Admin Password!");
  }

  if (loading) {
    return <div style={{ background: "#05050a", color: "#00e5ff", minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center", fontWeight: "bold" }}>⚡ CONNECTING TO EFOOTBALL CLOUD SERVER...</div>;
  }

  return (
    <div style={{ background: "#05050a", color: "#f7fafc", minHeight: "100vh", fontFamily: "system-ui, sans-serif", padding: "20px" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, borderBottom: "1px solid #1e1e2e", paddingBottom: 16 }}>
        <div>
          <h1 style={{ color: "#00e5ff", margin: 0, fontSize: 22, fontWeight: 900, letterSpacing: 1 }}>{LEAGUE_NAME}</h1>
          {seasonStarted && <span style={{ color: "#a0aec0", fontSize: 12 }}>CURRENTLY ON: <b>MATCHDAY {currentMatchday > totalMatchdays ? "COMPLETED" : currentMatchday}</b></span>}
        </div>
        <button onClick={() => { setAdminOpen(true); setAdminAuth(false); setAdminPwd(""); setAdminMsg(""); setAdminError(""); }} style={{ background: "#1a1a2e", color: "#00e5ff", border: "1px solid #00e5ff", padding: "8px 16px", borderRadius: 4, cursor: "pointer", fontWeight: "bold" }}>⚙ SETUP</button>
      </header>

      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        {["table", "fixtures", "results"].map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: "12px", borderRadius: 4, border: "1px solid #1e1e2e", background: tab === t ? "#00e5ff" : "#0f0f1a", color: tab === t ? "#05050a" : "#a0aec0", fontWeight: "bold", textTransform: "uppercase", fontSize: 13, cursor: "pointer" }}>
            {t === "table" ? "🏆 Standings" : t === "fixtures" ? "📅 Fixtures" : "✅ Results"}
          </button>
        ))}
      </div>

      <div>
        {tab === "table" && (
          <div style={{ background: "#0f0f1a", border: "1px solid #1e1e2e", borderRadius: 6, overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 14 }}>
              <thead>
                <tr style={{ background: "#1a1a2e", color: "#a0aec0" }}>
                  <th style={{ padding: 14 }}>Pos</th>
                  <th style={{ padding: 14 }}>Player</th>
                  <th style={{ padding: 6, textAlign: "center" }}>P</th>
                  <th style={{ padding: 6, textAlign: "center" }}>W</th>
                  <th style={{ padding: 6, textAlign: "center" }}>D</th>
                  <th style={{ padding: 6, textAlign: "center" }}>L</th>
                  <th style={{ padding: 6, textAlign: "center" }}>GD</th>
                  <th style={{ padding: 14, textAlign: "center", color: "#00e5ff" }}>Pts</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((row, index) => (
                  <tr key={row.id} style={{ borderBottom: "1px solid #161624" }}>
                    <td style={{ padding: 14, fontWeight: "bold" }}>{index + 1}</td>
                    <td style={{ padding: 14, fontWeight: "bold" }}>{row.name}</td>
                    <td style={{ padding: 6, textAlign: "center" }}>{row.P}</td>
                    <td style={{ padding: 6, textAlign: "center", color: "#00c853" }}>{row.W}</td>
                    <td style={{ padding: 6, textAlign: "center", color: "#a0aec0" }}>{row.D}</td>
                    <td style={{ padding: 6, textAlign: "center", color: "#ef5350" }}>{row.L}</td>
                    <td style={{ padding: 6, textAlign: "center", fontWeight: "bold" }}>{row.GD}</td>
                    <td style={{ padding: 14, textAlign: "center", fontWeight: "900", color: "#00e5ff" }}>{row.Pts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "fixtures" && (
          <div>
            {!seasonStarted ? (
              <div style={{ padding: 40, textAlign: "center", color: "#4a5568", background: "#0f0f1a", border: "1px solid #1e1e2e", borderRadius: 6 }}>League hasn't started. Go to Setup!</div>
            ) : currentMatchday > totalMatchdays ? (
              <div style={{ padding: 40, textAlign: "center", color: "#00e5ff" }}>🏆 LEAGUE COMPLETE!</div>
            ) : (
              <div style={{ background: "#0f0f1a", border: "1px solid #1e1e2e", borderRadius: 6 }}>
                <div style={{ padding: 16, background: "#1a1a2e", color: "#00e5ff", fontWeight: "bold" }}>MATCHDAY {currentMatchday}</div>
                {fixtures.filter(f => f.round === currentMatchday).map((f) => (
                  <div key={f.id} style={{ display: "flex", alignItems: "center", padding: 16, borderBottom: "1px solid #161624" }}>
                    <div style={{ flex: 1, textAlign: "right", paddingRight: 16 }}>{playerName(f.homeId)}</div>
                    <button onClick={() => openSubmit(f)} style={{ background: "#00e5ff", border: "none", color: "#05050a", padding: "8px 16px", borderRadius: 4, fontWeight: "bold", cursor: "pointer" }}>SUBMIT</button>
                    <div style={{ flex: 1, textAlign: "left", paddingLeft: 16 }}>{playerName(f.awayId)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "results" && (
          <div>
            {fixtures.filter(f => f.played).map(f => (
              <div key={f.id} style={{ display: "flex", padding: 12, background: "#0f0f1a", borderBottom: "1px solid #161624" }}>
                <div style={{ flex: 1, textAlign: "right" }}>{playerName(f.homeId)}</div>
                <div style={{ margin: "0 15px", fontWeight: "bold", color: "#00e5ff" }}>{f.homeGoals} - {f.awayGoals}</div>
                <div style={{ flex: 1, textAlign: "left" }}>{playerName(f.awayId)}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {submitOpen && selectedFixture && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(5,5,10,0.85)", display: "flex", justifyContent: "center", alignItems: "center", padding: 20, zIndex: 999 }}>
          <div style={{ background: "#0f0f1a", border: "1px solid #1e1e2e", borderRadius: 8, padding: 24, width: "100%", maxWidth: 400 }}>
            <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
              <input type="number" placeholder="Home" value={hGoals} onChange={(e) => setHGoals(e.target.value)} style={{ flex: 1, background: "#1a1a2e", color: "#fff", padding: 12, borderRadius: 4, border: "1px solid #1e1e2e" }} />
              <input type="number" placeholder="Away" value={aGoals} onChange={(e) => setAGoals(e.target.value)} style={{ flex: 1, background: "#1a1a2e", color: "#fff", padding: 12, borderRadius: 4, border: "1px solid #1e1e2e" }} />
            </div>
            <input type="password" placeholder="League Password" value={submitPwd} onChange={(e) => setSubmitPwd(e.target.value)} style={{ width: "93%", background: "#1a1a2e", color: "#fff", padding: 12, borderRadius: 4, marginBottom: 16, border: "1px solid #1e1e2e" }} />
            {submitError && <div style={{ color: "#ef5350", marginBottom: 12 }}>{submitError}</div>}
            {submitSuccess && <div style={{ color: "#00c853", marginBottom: 12 }}>{submitSuccess}</div>}
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={submitResult} style={{ flex: 1, background: "#00e5ff", border: "none", padding: 12, borderRadius: 4, fontWeight: "bold" }}>SAVE</button>
              <button onClick={() => setSubmitOpen(false)} style={{ flex: 1, background: "transparent", border: "1px solid #1e1e2e", color: "#a0aec0", padding: 12, borderRadius: 4 }}>CANCEL</button>
            </div>
          </div>
        </div>
      )}

      {adminOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(5,5,10,0.85)", display: "flex", justifyContent: "center", alignItems: "center", padding: 20, zIndex: 999 }}>
          <div style={{ background: "#0f0f1a", border: "1px solid #1e1e2e", borderRadius: 8, padding: 24, width: "100%", maxWidth: 440 }}>
            {!adminAuth ? (
              <div>
                <input type="password" placeholder="Admin Password" value={adminPwd} onChange={(e) => setAdminPwd(e.target.value)} style={{ width: "94%", background: "#1a1a2e", color: "#fff", padding: 12, borderRadius: 4, marginBottom: 16, border: "1px solid #1e1e2e" }} />
                {adminError && <div style={{ color: "#ef5350", marginBottom: 12 }}>{adminError}</div>}
                <div style={{ display: "flex", gap: 10 }}>
                  <button onClick={adminLogin} style={{ flex: 1, background: "#00e5ff", padding: 12, borderRadius: 4, fontWeight: "bold", border: "none" }}>LOGIN</button>
                  <button onClick={() => setAdminOpen(false)} style={{ flex: 1, background: "transparent", border: "1px solid #1e1e2e", color: "#a0aec0", padding: 12, borderRadius: 4, fontWeight: "bold" }}>CANCEL</button>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                  <input placeholder="Nickname" value={newPlayerName} onChange={(e) => setNewPlayerName(e.target.value)} style={{ flex: 1, background: "#1a1a2e", color: "#fff", padding: 10, borderRadius: 4, border: "1px solid #1e1e2e" }} />
                  <button onClick={addPlayer} style={{ background: "#00e5ff", padding: "10px 16px", borderRadius: 4, fontWeight: "bold", border: "none" }}>ADD</button>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
                  {players.map((p) => (
                    <div key={p.id} style={{ background: "#1a1a2e", padding: "6px 12px", borderRadius: 4, fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}>
                      {p.name} <span onClick={() => removePlayer(p.id)} style={{ cursor: "pointer", color: "#ef5350", fontWeight: "bold" }}>×</span>
                    </div>
                  ))}
                </div>
                {adminMsg && <div style={{ color: "#00e5ff", marginBottom: 12, fontWeight: "bold" }}>{adminMsg}</div>}
                <button onClick={startSeason} style={{ width: "100%", background: "#00c853", color: "#fff", padding: 12, borderRadius: 4, fontWeight: "bold", marginBottom: 8, border: "none" }}>🚀 START SEASON</button>
                <button onClick={resetSeason} style={{ width: "100%", background: "#ef5350", color: "#fff", padding: 12, borderRadius: 4, fontWeight: "bold", marginBottom: 8, border: "none" }}>🔄 RESET LEAGUE</button>
                <button onClick={() => setAdminOpen(false)} style={{ width: "100%", background: "transparent", border: "1px solid #1e1e2e", color: "#a0aec0", padding: 12, borderRadius: 4, fontWeight: "bold" }}>❌ CLOSE SETUP</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
