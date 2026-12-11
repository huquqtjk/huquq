"use client";
import React, { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { Badge, Button, Empty, ErrorBox, Field, Spinner, toast, useAction } from "../components/ui";
import { LANGS, useI18n } from "../lib/i18n";
import { dropOutboxItem, flush, offlineEnabled, outbox, OutboxItem, setOfflineEnabled } from "../lib/offline";
import { useCached, useSession } from "../lib/session";
import type { Device, Notice } from "../lib/types";

export function NotificationsPage() {
  const { api } = useSession();
  const { t, dateTime } = useI18n();
  const { data, loading, error, setData } = useCached<Notice[]>("notifications", () => api.notifications());
  const read = async (n: Notice) => {
    if (n.read) return;
    try { await api.readNotification(n.id); } catch { /* offline: stays unread */ }
    setData((data || []).map((x) => (x.id === n.id ? { ...x, read: true } : x)));
  };
  if (loading && !data) return <Spinner />;
  return (
    <div className="card">
      <ErrorBox error={error} />
      {!data?.length ? <Empty>{t("notif.empty")}</Empty> : (
        <ul className="list">
          {data.map((n) => (
            <li key={n.id} className="row" style={{ alignItems: "flex-start" }}>
              <span className="tile" style={{ padding: 0, border: 0 }}><span className="ico" style={{ width: 38, height: 38 }}><Icon name={n.kind.startsWith("access") ? "key" : n.kind.startsWith("security") ? "shield" : n.kind.startsWith("appointment") ? "calendar" : "bell"} size={18} /></span></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row"><b>{t(`notif.${n.title}`)}</b>{!n.read && <Badge tone="blue">{t("notif.new")}</Badge>}</div>
                {n.body && <div className="small">{n.body}</div>}
                <div className="tiny muted">{dateTime(n.created_at)}</div>
              </div>
              {!n.read && <Button size="sm" variant="secondary" onClick={() => read(n)}>{t("notif.mark_read")}</Button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SettingsPage({ children }: { children?: React.ReactNode }) {
  const { api, user, online, signedIn } = useSession();
  const { t, lang, setLang, dateTime } = useI18n();
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [offline, setOffline] = useState(user ? offlineEnabled(user.id) : false);
  const [queue, setQueue] = useState<OutboxItem[]>([]);
  const pw = useAction();
  const [oldPw, setOldPw] = useState(""); const [newPw, setNewPw] = useState("");
  const loadDevices = () => api.devices().then(setDevices).catch(() => setDevices([]));
  const loadQueue = () => { if (user) outbox(user.id).then(setQueue); };
  useEffect(() => { loadDevices(); loadQueue(); }, []); // eslint-disable-line
  const sync = async () => { if (!user) return; try { const r = await flush(api, user.id); toast(t("sync.done", { n: r.sent })); } catch { toast(t("err.network")); } loadQueue(); };
  const mock = api.mode === "mock" ? (api as any) : null;
  const [simOff, setSimOff] = useState<boolean>(mock?.simulatedOffline || false);

  return (
    <div className="stack">
      {children}
      <div className="card">
        <h3>{t("settings.language")}</h3>
        <div className="chips">
          {LANGS.map((l) => <button key={l.code} className="chip" aria-pressed={lang === l.code} onClick={() => { setLang(l.code); api.updateMe({ language: l.code }).then(signedIn).catch(() => undefined); }}>{l.label}</button>)}
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>{t("settings.offline")}</h3><Badge tone={online ? "green" : "amber"}>{online ? t("common.online") : t("common.offline")}</Badge></div>
        <label className="check">
          <input type="checkbox" checked={offline} onChange={(e) => { if (user) { setOfflineEnabled(user.id, e.target.checked); setOffline(e.target.checked); } }} />
          <span>{t("settings.offline_personal")}<br /><span className="small muted">{t("settings.offline_hint")}</span></span>
        </label>
        <div className="row" style={{ marginTop: 12 }}>
          <Button variant="secondary" size="sm" icon="sync" onClick={sync} disabled={!online}>{t("sync.now")}</Button>
          <span className="small muted">{t("sync.queue", { n: queue.filter((q) => !q.result).length })}</span>
        </div>
        {queue.filter((q) => q.result).map((q) => (
          <div key={q.op.client_op_id} className="alert warn" style={{ marginTop: 10 }}>
            <Icon name="alert" size={18} />
            <div style={{ flex: 1 }}><b>{t(`sync.${q.result!.status}`)}</b> · {q.op.entity} · {q.result!.reason}
              {q.result!.conflicting_fields?.length ? <div className="small">{t("sync.fields")}: {q.result!.conflicting_fields.join(", ")}</div> : null}</div>
            <Button size="sm" variant="secondary" onClick={async () => { if (user) { await dropOutboxItem(user.id, q.op.client_op_id); loadQueue(); } }}>{t("sync.keep_server")}</Button>
          </div>
        ))}
        {mock && (
          <label className="check" style={{ marginTop: 14 }}>
            <input type="checkbox" checked={simOff} onChange={(e) => { mock.setSimulatedOffline(e.target.checked); setSimOff(e.target.checked); }} />
            <span>{t("demo.simulate_offline")}</span>
          </label>
        )}
      </div>

      <div className="card">
        <h3>{t("settings.devices")}</h3>
        <p className="small muted">{t("settings.devices_hint")}</p>
        {!devices ? <Spinner /> : (
          <ul className="list">
            {devices.map((d) => (
              <li key={d.id} className="row between">
                <div><Icon name="phoneDevice" size={18} /> <b>{d.name}</b> <span className="muted small">· {d.platform}</span>
                  {d.current && <> <Badge tone="blue">{t("settings.this_device")}</Badge></>}
                  <div className="tiny muted">{t("settings.last_seen")}: {dateTime(d.last_seen_at)}</div></div>
                {d.active ? (!d.current && <Button size="sm" variant="secondary" onClick={async () => { await api.revokeDevice(d.id); toast(t("settings.device_revoked")); loadDevices(); }}>{t("settings.sign_out_device")}</Button>)
                  : <Badge>{t("settings.signed_out")}</Badge>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <h3>{t("settings.password")}</h3>
        <form className="form-grid" onSubmit={async (e) => { e.preventDefault(); const ok = await pw.run(async () => { await api.changePassword(oldPw, newPw); return true; }); if (ok) { toast(t("settings.password_changed")); setOldPw(""); setNewPw(""); } }}>
          <Field label={t("auth.password_current")} htmlFor="opw"><input id="opw" className="input" type="password" autoComplete="current-password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} required /></Field>
          <Field label={t("auth.password_new")} hint={t("auth.password_rules")} htmlFor="npw"><input id="npw" className="input" type="password" autoComplete="new-password" minLength={10} value={newPw} onChange={(e) => setNewPw(e.target.value)} required /></Field>
          <div style={{ alignSelf: "end" }}><Button type="submit" loading={pw.busy}>{t("common.save")}</Button></div>
        </form>
        <ErrorBox error={pw.error} />
        <p className="small muted" style={{ marginTop: 10 }}><Icon name="lock" size={14} /> {t("settings.mfa_on")}</p>
      </div>

      {mock && (
        <div className="card">
          <h3>{t("demo.title")}</h3>
          <p className="small muted">{t("demo.reset_hint")}</p>
          <Button variant="secondary" onClick={() => { mock.resetDemo(); location.reload(); }}>{t("demo.reset")}</Button>
        </div>
      )}
    </div>
  );
}
