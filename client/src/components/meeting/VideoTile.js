
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Track,
  ParticipantEvent,
} from "livekit-client";
import {
  Mic,
  MicOff,
  VideoOff,
  MonitorUp,
} from "lucide-react";

export default function VideoTile({
  participant,
  isLocal = false,
  isMicEnabled = true,
  isCameraEnabled = true,
}) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const attachedTrackRef = useRef(null);

  const [isScreenSharing, setIsScreenSharing] = useState(false);

  const name = isLocal
    ? "You"
    : participant?.name || "Participant";

  const cameraOff = isLocal
    ? !isCameraEnabled
    : !participant?.isCameraEnabled;

  const microphoneOff = isLocal
    ? !isMicEnabled
    : !participant?.isMicrophoneEnabled;

  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  // Camera and screen-share video handling.
  useEffect(() => {
    if (!participant || !videoRef.current) return;

    const element = videoRef.current;

    const syncVideoTrack = () => {
      const screenPublication =
        participant.getTrackPublication(
          Track.Source.ScreenShare
        );

      const cameraPublication =
        participant.getTrackPublication(
          Track.Source.Camera
        );

      const activePublication =
        screenPublication?.track
          ? screenPublication
          : cameraPublication?.track
            ? cameraPublication
            : null;

      const nextTrack = activePublication?.track || null;

      if (attachedTrackRef.current === nextTrack) {
        setIsScreenSharing(
          activePublication?.source === Track.Source.ScreenShare
        );
        return;
      }

      if (attachedTrackRef.current) {
        attachedTrackRef.current.detach(element);
        attachedTrackRef.current = null;
      }

      if (nextTrack) {
        nextTrack.attach(element);
        attachedTrackRef.current = nextTrack;
      }

      setIsScreenSharing(
        activePublication?.source === Track.Source.ScreenShare
      );
    };

    const handleTrackSubscribed = () => syncVideoTrack();
    const handleTrackUnsubscribed = () => syncVideoTrack();
    const handleTrackPublished = () => syncVideoTrack();
    const handleTrackUnpublished = () => syncVideoTrack();

    syncVideoTrack();

    participant.on(
      ParticipantEvent.TrackSubscribed,
      handleTrackSubscribed
    );

    participant.on(
      ParticipantEvent.TrackUnsubscribed,
      handleTrackUnsubscribed
    );

    participant.on(
      ParticipantEvent.TrackPublished,
      handleTrackPublished
    );

    participant.on(
      ParticipantEvent.TrackUnpublished,
      handleTrackUnpublished
    );

    return () => {
      participant.off(
        ParticipantEvent.TrackSubscribed,
        handleTrackSubscribed
      );

      participant.off(
        ParticipantEvent.TrackUnsubscribed,
        handleTrackUnsubscribed
      );

      participant.off(
        ParticipantEvent.TrackPublished,
        handleTrackPublished
      );

      participant.off(
        ParticipantEvent.TrackUnpublished,
        handleTrackUnpublished
      );

      if (attachedTrackRef.current) {
        attachedTrackRef.current.detach(element);
        attachedTrackRef.current = null;
      }
    };
  }, [participant]);

  // Remote microphone audio.
  useEffect(() => {
    if (isLocal || !participant || !audioRef.current) return;

    const element = audioRef.current;

    const attachAudio = (track, publication) => {
      if (
        track?.kind === Track.Kind.Audio &&
        publication?.source === Track.Source.Microphone
      ) {
        track.attach(element);
      }
    };

    const detachAudio = (track, publication) => {
      if (
        track?.kind === Track.Kind.Audio &&
        publication?.source === Track.Source.Microphone
      ) {
        track.detach(element);
      }
    };

    const publication = participant.getTrackPublication(
      Track.Source.Microphone
    );

    if (publication?.track) {
      publication.track.attach(element);
    }

    participant.on(
      ParticipantEvent.TrackSubscribed,
      attachAudio
    );

    participant.on(
      ParticipantEvent.TrackUnsubscribed,
      detachAudio
    );

    return () => {
      participant.off(
        ParticipantEvent.TrackSubscribed,
        attachAudio
      );

      participant.off(
        ParticipantEvent.TrackUnsubscribed,
        detachAudio
      );

      if (publication?.track) {
        publication.track.detach(element);
      }
    };
  }, [participant, isLocal]);

  return (
    <div className="relative aspect-video min-h-[130px] sm:min-h-[180px] overflow-hidden rounded-xl sm:rounded-2xl border border-white/10 bg-black">

      {!cameraOff || isScreenSharing ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={`h-full w-full ${
            isScreenSharing
              ? "object-contain bg-black"
              : "object-contain sm:object-cover"
          }`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#142B55] to-[#090D18]">
          <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-white/10 text-2xl font-bold text-white">
            {initials}
          </div>
        </div>
      )}

      {!isLocal && (
        <audio
          ref={audioRef}
          autoPlay
          playsInline
        />
      )}

      <div className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3 flex items-center gap-2 rounded-lg bg-black/70 px-2 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm text-white backdrop-blur-md">
        <span>{name}</span>

        {isScreenSharing && (
          <MonitorUp
            size={15}
            className="text-blue-300"
          />
        )}

        {microphoneOff ? (
          <MicOff size={15} className="text-red-400" />
        ) : (
          <Mic size={15} />
        )}
      </div>

      {cameraOff && !isScreenSharing && (
        <div className="absolute right-2 top-2 rounded-lg bg-black/50 p-2 text-white">
          <VideoOff size={16} />
        </div>
      )}
    </div>
  );
}
