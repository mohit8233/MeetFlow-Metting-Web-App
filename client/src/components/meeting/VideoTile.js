
"use client";

import { useEffect, useRef, useState } from "react";
import { Track, ParticipantEvent } from "livekit-client";
import { Mic, MicOff, VideoOff, MonitorUp } from "lucide-react";

export default function VideoTile({
  participant,
  isLocal = false,
  isMicEnabled,
  isCameraEnabled,
}) {
  const videoRef = useRef(null);
  const audioContainerRef = useRef(null);
  const attachedVideoTrackRef = useRef(null);
  const attachedAudioTracksRef = useRef(new Map());

  const [hasVideoTrack, setHasVideoTrack] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [microphoneEnabled, setMicrophoneEnabled] = useState(false);

  const name = isLocal
    ? "You"
    : participant?.name || "Participant";

  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    if (!participant) return;

    const syncParticipantState = () => {
      const cameraPublication = participant.getTrackPublication(
        Track.Source.Camera
      );

      const screenPublication = participant.getTrackPublication(
        Track.Source.ScreenShare
      );

      const micPublication = participant.getTrackPublication(
        Track.Source.Microphone
      );

      setCameraEnabled(
        isLocal
          ? (isCameraEnabled ?? participant.isCameraEnabled)
          : Boolean(cameraPublication?.track && !cameraPublication.isMuted)
      );

      setMicrophoneEnabled(
        isLocal
          ? (isMicEnabled ?? participant.isMicrophoneEnabled)
          : Boolean(micPublication?.track && !micPublication.isMuted)
      );
    };

    syncParticipantState();

    const events = [
      ParticipantEvent.TrackPublished,
      ParticipantEvent.TrackUnpublished,
      ParticipantEvent.TrackSubscribed,
      ParticipantEvent.TrackUnsubscribed,
      ParticipantEvent.TrackMuted,
      ParticipantEvent.TrackUnmuted,
    ];

    events.forEach((event) => {
      participant.on(event, syncParticipantState);
    });

    return () => {
      events.forEach((event) => {
        participant.off(event, syncParticipantState);
      });
    };
  }, [participant, isLocal, isCameraEnabled, isMicEnabled]);

  // Attach camera or screen-share video.
  useEffect(() => {
    if (!participant || !videoRef.current) return;

    const element = videoRef.current;

    const syncVideoTrack = () => {
      const screenPublication = participant.getTrackPublication(
        Track.Source.ScreenShare
      );

      const cameraPublication = participant.getTrackPublication(
        Track.Source.Camera
      );

      const screenTrack =
        screenPublication?.track && !screenPublication.isMuted
          ? screenPublication.track
          : null;

      const cameraTrack =
        cameraPublication?.track && !cameraPublication.isMuted
          ? cameraPublication.track
          : null;

      const nextTrack = screenTrack || cameraTrack;

      if (attachedVideoTrackRef.current !== nextTrack) {
        if (attachedVideoTrackRef.current) {
          attachedVideoTrackRef.current.detach(element);
        }

        attachedVideoTrackRef.current = null;

        if (nextTrack) {
          nextTrack.attach(element);
          attachedVideoTrackRef.current = nextTrack;
        }
      }

      setHasVideoTrack(Boolean(nextTrack));
      setIsScreenSharing(Boolean(screenTrack));
    };

    const handleTrackSubscribed = () => syncVideoTrack();
    const handleTrackUnsubscribed = () => syncVideoTrack();
    const handleTrackPublished = () => syncVideoTrack();
    const handleTrackUnpublished = () => syncVideoTrack();
    const handleTrackMuted = () => syncVideoTrack();
    const handleTrackUnmuted = () => syncVideoTrack();

    const handlers = [
      [ParticipantEvent.TrackSubscribed, handleTrackSubscribed],
      [ParticipantEvent.TrackUnsubscribed, handleTrackUnsubscribed],
      [ParticipantEvent.TrackPublished, handleTrackPublished],
      [ParticipantEvent.TrackUnpublished, handleTrackUnpublished],
      [ParticipantEvent.TrackMuted, handleTrackMuted],
      [ParticipantEvent.TrackUnmuted, handleTrackUnmuted],
    ];

    syncVideoTrack();

    handlers.forEach(([event, handler]) => {
      participant.on(event, handler);
    });

    return () => {
      handlers.forEach(([event, handler]) => {
        participant.off(event, handler);
      });

      if (attachedVideoTrackRef.current) {
        attachedVideoTrackRef.current.detach(element);
        attachedVideoTrackRef.current = null;
      }

      setHasVideoTrack(false);
      setIsScreenSharing(false);
    };
  }, [participant]);

  // Attach each remote microphone track independently.
  useEffect(() => {
    if (isLocal || !participant || !audioContainerRef.current) {
      return;
    }

    const container = audioContainerRef.current;

    const attachAudio = (track, publication) => {
      if (
        track?.kind !== Track.Kind.Audio ||
        publication?.source !== Track.Source.Microphone ||
        attachedAudioTracksRef.current.has(track)
      ) {
        return;
      }

      const audioElement = track.attach();

      audioElement.autoplay = true;
      audioElement.playsInline = true;

      container.appendChild(audioElement);
      attachedAudioTracksRef.current.set(track, audioElement);
    };

    const detachAudio = (track) => {
      if (!track) return;

      const audioElement = attachedAudioTracksRef.current.get(track);

      if (audioElement) {
        track.detach(audioElement);
        audioElement.remove();
        attachedAudioTracksRef.current.delete(track);
      }
    };

    participant.trackPublications.forEach((publication) => {
      if (publication.track) {
        attachAudio(publication.track, publication);
      }
    });

    participant.on(ParticipantEvent.TrackSubscribed, attachAudio);
    participant.on(ParticipantEvent.TrackUnsubscribed, detachAudio);

    return () => {
      participant.off(ParticipantEvent.TrackSubscribed, attachAudio);
      participant.off(ParticipantEvent.TrackUnsubscribed, detachAudio);

      attachedAudioTracksRef.current.forEach((audioElement, track) => {
        track.detach(audioElement);
        audioElement.remove();
      });

      attachedAudioTracksRef.current.clear();
    };
  }, [participant, isLocal]);

  const cameraOff = !cameraEnabled;
  const microphoneOff = !microphoneEnabled;

  const showVideo =
    hasVideoTrack && (isScreenSharing || cameraEnabled);

  return (
    <div className="relative aspect-video min-h-[130px] overflow-hidden rounded-xl border border-white/10 bg-black sm:min-h-[180px] sm:rounded-2xl">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={`h-full w-full ${
          isScreenSharing
            ? "bg-black object-contain"
            : "object-cover"
        } ${showVideo ? "block" : "hidden"}`}
      />

      {!showVideo && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#142B55] to-[#090D18]">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-2xl font-bold text-white sm:h-20 sm:w-20">
            {initials}
          </div>
        </div>
      )}

      {!isLocal && (
        <div
          ref={audioContainerRef}
          className="pointer-events-none absolute h-0 w-0 overflow-hidden"
        />
      )}

      <div className="absolute bottom-2 left-2 flex items-center gap-2 rounded-lg bg-black/70 px-2 py-1.5 text-xs text-white backdrop-blur-md sm:bottom-3 sm:left-3 sm:px-3 sm:py-2 sm:text-sm">
        <span>{name}</span>

        {isScreenSharing && (
          <MonitorUp size={15} className="text-blue-300" />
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
