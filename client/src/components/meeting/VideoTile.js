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
  const cameraVideoRef = useRef(null);
  const screenVideoRef = useRef(null);
  const audioContainerRef = useRef(null);

  const attachedCameraTrackRef = useRef(null);
  const attachedScreenTrackRef = useRef(null);
  const attachedAudioTracksRef = useRef(new Map());

  const [hasCameraTrack, setHasCameraTrack] = useState(false);
  const [hasScreenShareTrack, setHasScreenShareTrack] = useState(false);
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

  // Camera and screen share are attached independently.
  useEffect(() => {
    if (!participant) return;

    const attachTrack = (track, element, attachedRef) => {
      if (attachedRef.current === track) return;

      if (attachedRef.current) {
        if (element) {
          attachedRef.current.detach(element);
        } else {
          attachedRef.current.detach();
        }
        attachedRef.current = null;
      }

      if (!track || !element) return;

      track.attach(element);
      attachedRef.current = track;

      element.autoplay = true;
      element.playsInline = true;

      const playPromise = element.play();

      if (playPromise?.catch) {
        playPromise.catch((error) => {
          console.warn("Video playback could not start:", error);
        });
      }
    };

    const syncVideoTracks = () => {
      const cameraPublication = participant.getTrackPublication(
        Track.Source.Camera
      );

      const screenPublication = participant.getTrackPublication(
        Track.Source.ScreenShare
      );

      const cameraTrack =
        cameraPublication?.track && !cameraPublication.isMuted
          ? cameraPublication.track
          : null;

      const screenTrack =
        screenPublication?.track && !screenPublication.isMuted
          ? screenPublication.track
          : null;

      attachTrack(
        cameraTrack,
        cameraVideoRef.current,
        attachedCameraTrackRef
      );

      attachTrack(
        screenTrack,
        screenVideoRef.current,
        attachedScreenTrackRef
      );

      setHasCameraTrack(Boolean(cameraTrack));
      setHasScreenShareTrack(Boolean(screenTrack));
    };

    const trackEvents = [
      ParticipantEvent.TrackSubscribed,
      ParticipantEvent.TrackUnsubscribed,
      ParticipantEvent.TrackPublished,
      ParticipantEvent.TrackUnpublished,
      ParticipantEvent.TrackMuted,
      ParticipantEvent.TrackUnmuted,
    ];

    trackEvents.forEach((event) => {
      participant.on(event, syncVideoTracks);
    });

    syncVideoTracks();

    return () => {
      trackEvents.forEach((event) => {
        participant.off(event, syncVideoTracks);
      });

      if (attachedCameraTrackRef.current) {
        attachedCameraTrackRef.current.detach(cameraVideoRef.current);
        attachedCameraTrackRef.current = null;
      }

      if (attachedScreenTrackRef.current) {
        attachedScreenTrackRef.current.detach(screenVideoRef.current);
        attachedScreenTrackRef.current = null;
      }
    };
  }, [participant]);
  // Attach every remote microphone track independently.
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

  const showCamera = hasCameraTrack && cameraEnabled;
  const showScreenShare = hasScreenShareTrack;
  const showAnyVideo = showCamera || showScreenShare;

  return (
    <div className="relative aspect-video min-h-[130px] overflow-hidden rounded-xl border border-white/10 bg-black sm:min-h-[180px] sm:rounded-2xl">

      <video
        ref={screenVideoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={
          showScreenShare
            ? "absolute inset-0 z-0 h-full w-full bg-black object-contain"
            : "hidden"
        }
      />

      <video
        ref={cameraVideoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={
          showCamera
            ? showScreenShare
              ? "absolute bottom-3 right-3 z-10 h-1/3 w-1/3 rounded-xl border-2 border-white/30 bg-black object-cover shadow-xl"
              : "absolute inset-0 z-0 h-full w-full object-cover"
            : "hidden"
        }
      />

      {!showAnyVideo && (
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

      <div className="absolute bottom-2 left-2 z-20 flex items-center gap-2 rounded-lg bg-black/70 px-2 py-1.5 text-xs text-white backdrop-blur-md sm:bottom-3 sm:left-3 sm:px-3 sm:py-2 sm:text-sm">
        <span>{name}</span>

        {showScreenShare && (
          <MonitorUp size={15} className="text-blue-300" />
        )}

        {microphoneOff ? (
          <MicOff size={15} className="text-red-400" />
        ) : (
          <Mic size={15} />
        )}
      </div>

      {cameraOff && !showScreenShare && (
        <div className="absolute right-2 top-2 z-20 rounded-lg bg-black/50 p-2 text-white">
          <VideoOff size={16} />
        </div>
      )}
    </div>
  );
}

