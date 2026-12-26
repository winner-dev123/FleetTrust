"use client";

import { copy, fill } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import type { FriendRequestDto } from "@fleettrust/types";
import { useState } from "react";

import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { Button } from "./button";
import { Notice } from "./feedback";
import { Panel, Row, RowList } from "./ui";

const t = copy.web.app.community;

export interface FriendRequestOutcome {
  ok: boolean;
  text: string;
}

/**
 * Accept and Decline for one incoming friend request. Reports what happened (to show as a
 * notice) once the API has answered; `onDone` runs after either outcome.
 */
export function FriendRequestActions({
  request,
  onDone,
}: {
  request: FriendRequestDto;
  onDone: (outcome: FriendRequestOutcome) => void;
}) {
  const { api } = useSession();
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const name = request.person.displayName;

  async function answer(choice: "accept" | "decline") {
    setBusy(choice);
    try {
      if (choice === "accept") {
        await api.acceptFriendRequest(request.id);
        onDone({ ok: true, text: fill(t.nowFriends, { name }) });
      } else {
        await api.declineFriendRequest(request.id);
        onDone({ ok: true, text: t.declined });
      }
    } catch (failure) {
      onDone({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <span className="cluster">
      <Button
        busy={busy === "accept"}
        disabled={busy !== null}
        onClick={() => void answer("accept")}
      >
        {t.accept}
        <span className="visually-hidden">: {name}</span>
      </Button>
      <Button
        variant="ghost"
        busy={busy === "decline"}
        disabled={busy !== null}
        onClick={() => void answer("decline")}
      >
        {t.decline}
        <span className="visually-hidden">: {name}</span>
      </Button>
    </span>
  );
}

/**
 * Incoming friend requests with Accept and Decline, at the top of the messages inbox. Renders
 * nothing while there are none, or if they can't be loaded: the page around it still works.
 */
export function FriendRequestsPanel({ onAnswered }: { onAnswered?: () => void }) {
  const { api } = useSession();
  const requests = useLoad(() => api.friendRequests("incoming"), "friend-requests-incoming");
  const [outcome, setOutcome] = useState<FriendRequestOutcome | null>(null);
  const list = requests.status === "ready" ? requests.data : [];

  return (
    <>
      {outcome ? (
        <Notice tone={outcome.ok ? "success" : "danger"} live="polite">
          <p>{outcome.text}</p>
        </Notice>
      ) : null}
      {list.length > 0 ? (
        <Panel id="friend-requests" title={t.friendRequests} icon="users">
          <RowList>
            {list.map((request) => (
              <Row
                key={request.id}
                icon="user"
                title={request.person.displayName}
                trailing={
                  <FriendRequestActions
                    request={request}
                    onDone={(result) => {
                      setOutcome(result);
                      requests.reload();
                      if (result.ok) onAnswered?.();
                    }}
                  />
                }
              />
            ))}
          </RowList>
        </Panel>
      ) : null}
    </>
  );
}
