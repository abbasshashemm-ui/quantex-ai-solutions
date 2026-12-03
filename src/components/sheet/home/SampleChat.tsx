"use client";

import { getProfile } from "@/lib/visitor/profiles";
import { useVisitorAnswer } from "@/lib/visitor/store";

/**
 * A sample conversation for the visitor's kind of business (a restaurant
 * until they answer). It is labelled as a sample; it is not a live chat.
 */
export function SampleChat() {
  const answer = useVisitorAnswer();
  const profile = getProfile(answer?.profile ?? "restaurant");
  return (
    <figure key={profile.id} className={`chat${answer ? " flash" : ""}`} aria-label={`Sample conversation, ${profile.chatName}`}>
      <figcaption className="mono dim">Sample · {profile.chatName}</figcaption>
      {profile.chat.map((message, index) => (
        <p key={index} className={`msg${message.from === "out" ? " msg--out" : ""}`}>
          {message.text}
        </p>
      ))}
      <p className="hand mono">→ {profile.handover}</p>
    </figure>
  );
}
