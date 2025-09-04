# Overview

PitchTrak is a comprehensive baseball pitch tracking and analytics platform designed for coaches to manage teams, log games in real-time, and analyze player performance. The application provides live pitch-by-pitch tracking during games, strike zone heatmaps, player statistics, and team management capabilities. Built as a full-stack application with modern web technologies, it enables coaches to capture detailed game data and generate insights to improve player development.

# User Preferences

Preferred communication style: Simple, everyday language.

# Planned Features

## Bullpen Mode
Feature request for a "Bullpen Mode" designed for practices and bullpen sessions. This would allow coaches to track pitches during practice scenarios without creating an official game record, providing valuable training data and player development insights in a practice environment.

## Analytics Enhancements
- **First Pitch Breakdown**: Add first pitch statistics breakdown to both left and right analytics grids in the strike zone interface, showing detailed first pitch tendencies and effectiveness for both batters and pitchers.
- **All Time Stats**: Create a new tab under Analytics called "All Time Stats" that aggregates statistics from all completed games. This should use the exact same metrics, visual design, and setup as the game reports but combine data across all games. Include both cumulative team performance statistics and all-time opponent statistics analysis with the same dual-perspective view switching capability.

## Game Logic Improvements
- **Batter Rotation Issue**: Fix batter rotation logic when batter does not get out. Currently when a batter walks, gets hit by pitch, or reaches base safely, the system does not advance to the next batter in the lineup. The batter rotation should advance after any completed at-bat regardless of outcome.
- **Base Runner Management**: Implement proper base runner advancement/removal logic when flyouts are recorded with runners on base. Currently runners remain on base after flyout results, but the system should automatically remove runners when appropriate (e.g., caught fly balls that don't advance runners).

## Known Issues
- **Manual Scoring System**: The "+1 Run" buttons in the live game tracker are currently disabled due to JavaScript execution issues in the React component. Despite multiple attempted fixes including React Query mutations, direct fetch calls, and basic HTML buttons, click handlers are not executing properly. This appears to be related to broader JavaScript errors in the browser console that prevent event handling in the LiveGameTracker component. The final score calculation and display system works correctly when scores are tracked through other means (automatic scoring from pitch results).

# System Architecture

## Frontend Architecture
The client is built with React and TypeScript, using Vite as the build tool and development server. The UI implements a modern design system using shadcn/ui components built on top of Radix UI primitives and styled with Tailwind CSS. The application uses Wouter for client-side routing and TanStack React Query for server state management and caching. The frontend follows a component-based architecture with reusable UI components, custom hooks for authentication and mobile detection, and separate pages for different application views (dashboard, games, players).

## Backend Architecture
The server is built with Express.js and TypeScript, implementing a RESTful API structure. The application uses session-based authentication integrated with Replit's OpenID Connect (OIDC) authentication system. API routes are organized by feature (teams, games, players, authentication) with middleware for authentication and request logging. The server implements a storage layer abstraction that defines interfaces for all database operations, making it easy to swap database implementations if needed.

## Data Storage
The application uses PostgreSQL as the primary database with Drizzle ORM for type-safe database interactions. The database schema is defined in TypeScript and includes tables for users, teams, games, at-bats, pitches, team players, and sessions. Drizzle provides automatic TypeScript type generation from the schema and handles migrations. The database connection uses Neon's serverless PostgreSQL adapter for improved performance and scalability.

## Authentication and Authorization
Authentication is handled through Replit's OIDC system using Passport.js with the OpenID Connect strategy. User sessions are stored in PostgreSQL using connect-pg-simple for session persistence. The system supports role-based access (coach, player, admin) and implements middleware to protect API routes requiring authentication. Session management includes automatic token refresh and proper session cleanup.

## External Dependencies
The application integrates with several external services and libraries:
- **Neon Database**: Serverless PostgreSQL hosting with WebSocket support for real-time connections
- **Replit Authentication**: OpenID Connect integration for user authentication and identity management
- **shadcn/ui Component Library**: Pre-built accessible UI components based on Radix UI primitives
- **TanStack React Query**: Server state management with caching, background updates, and optimistic updates
- **Tailwind CSS**: Utility-first CSS framework for styling with custom design tokens and theme configuration
- **Font Awesome**: Icon library for consistent iconography throughout the application
- **Google Fonts**: Web fonts including Architects Daughter, DM Sans, Fira Code, and Geist Mono for typography