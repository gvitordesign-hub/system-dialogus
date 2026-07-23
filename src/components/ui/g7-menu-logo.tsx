'use client';

import React from 'react';

interface G7MenuLogoProps {
  className?: string;
  showSquareBg?: boolean;
}

export function G7MenuLogo({ className = 'h-8 w-8', showSquareBg = true }: G7MenuLogoProps) {
  if (!showSquareBg) {
    // Only the inner icon mark
    return (
      <svg
        viewBox="0 0 500 500"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
      >
        {/* Chat bubble outline */}
        <path
          d="M250 80C145.066 80 60 165.066 60 270C60 316.48 76.602 359.083 104.382 392.208L85 450L152.792 430.618C182.917 448.398 217.52 460 250 460C354.934 460 440 374.934 440 270C440 165.066 354.934 80 250 80Z"
          stroke="currentColor"
          strokeWidth="32"
          fill="none"
        />
        {/* Stylized G7 + Fork Mark */}
        <path
          d="M160 220C160 197.909 177.909 180 200 180H260V220H200V250H250V320H200C177.909 320 160 302.091 160 280V220Z"
          fill="currentColor"
        />
        {/* Number 7 */}
        <path
          d="M280 180H340L300 320H265L300 220H280V180Z"
          fill="currentColor"
        />
        {/* Fork accent */}
        <path
          d="M250 195C255 195 260 190 260 180C260 170 255 165 250 165C245 165 240 170 240 180C240 190 245 195 250 195Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      <img
        src="/branding/icon.png"
        alt="G7 MENU"
        className="w-full h-full object-contain rounded-xl shadow-sm"
        onError={(e) => {
          // Fallback if image path is loading asynchronously
          const target = e.currentTarget;
          target.style.display = 'none';
        }}
      />
    </div>
  );
}

export default G7MenuLogo;
