import React from 'react';

export function DialoguLogo({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Outer loop representing connection, conversation, and the letter D */}
      <path
        d="M25 50C25 36.1929 36.1929 25 50 25C63.8071 25 75 36.1929 75 50C75 63.8071 63.8071 75 50 75H25V50Z"
        fill="url(#dialogu-logo-gradient)"
      />
      {/* Inner status dot / message tick representing real-time communication */}
      <circle cx="58" cy="50" r="7" fill="white" />
      <path
        d="M40 50L46 56L54 44"
        stroke="white"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <defs>
        <linearGradient
          id="dialogu-logo-gradient"
          x1="25"
          y1="25"
          x2="75"
          y2="75"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>
    </svg>
  );
}
