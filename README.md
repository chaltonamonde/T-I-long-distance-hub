# Long-Distance Couple Hub

Welcome to your personalized connection hub! This project was built using HTML, CSS, JavaScript, and optional Firebase Realtime Database sync. It features a modern glassmorphism aesthetic, Lottie animations, shared tasks, shared notes, and a turn-based Tic-Tac-Toe game for two people.

## Project Structure
- `index.html`: The main web page containing the layout and sections.
- `style.css`: All the styling, beautiful gradients, and fluid background blobs.
- `main.js`: Navigation, profile login, Firebase sync, local fallback, notes, tasks, and games.
- `firebase-config.js`: Your Firebase web app config. Replace the placeholder values before real-time sync will work.
- `firebase-config.example.js`: A copyable Firebase config template.
- `assets/`: Folders intended for your custom images, animations, and games.

## Two-User Shared Mode

The app now supports two profiles:

- `His`
- `Her`

Both users should enter the same room code on the login screen, for example `just-us`. When Firebase is configured, shared data is saved under:

```text
rooms/<room-code>/tasks/his
rooms/<room-code>/tasks/hers
rooms/<room-code>/tasks/together
rooms/<room-code>/notes
rooms/<room-code>/game
```

If Firebase is not configured yet, the app still opens in local mode, but updates only stay on that one browser.

## Firebase Setup for Real-Time Sync

1. Go to the Firebase Console and create a project.
2. Add a Web App in Firebase project settings.
3. Copy the Firebase web app config.
4. Open `firebase-config.js` and replace the placeholder values.
5. In Firebase, create a Realtime Database.
6. In Firebase Authentication, enable Anonymous sign-in.
7. Use development database rules while testing:

```json
{
  "rules": {
    "rooms": {
      "$room": {
        ".read": "auth != null",
        ".write": "auth != null"
      }
    }
  }
}
```

8. Open the site on both devices, choose different profiles, and enter the same room code.

Notes, tasks, and Tic-Tac-Toe moves will sync between both browsers. Tic-Tac-Toe uses a database transaction so only the correct player can place a move on their turn.

## How to Run the Project Locally in VS Code

1. **Open the Folder**: Open Visual Studio Code, click on **File > Open Folder**, and select the `long-distance-hub` folder.
2. **Preview the Site**: Since this project doesn't rely on a complex backend, you can simply open the `index.html` file in any modern web browser.
   - *Pro Tip:* To get the best development experience in VS Code, install the extension **"Live Server"** by Ritwick Dey.
   - Once installed, right-click on `index.html` and select **"Open with Live Server"**. This will open your site in the browser and automatically refresh it whenever you save a change in VS Code.

## Deploy on GitHub Pages

1. Create a new GitHub repository.
2. Push this folder to that repository.
3. In GitHub, open the repository settings.
4. Go to **Pages**.
5. Under **Build and deployment**, choose:
   - Source: **Deploy from a branch**
   - Branch: **main**
   - Folder: **/ root**
6. Save the settings.
7. GitHub will publish the site at a URL like:

```text
https://YOUR-GITHUB-USERNAME.github.io/YOUR-REPOSITORY-NAME/
```

If Firebase is configured in `firebase-config.js`, the deployed site will use the same real-time shared room data as your local version.

## Access the Site from Your Phone

If your phone says **"site not reached,"** that usually means the phone is trying to open a local address that only works on the computer.

1. Run the server from the `long-distance-hub` folder using the helper:
   - Double-click `run-local-server.bat`
   - Or open a terminal in the folder and run `python -m http.server 5500 --bind 0.0.0.0`
2. On your computer, open `http://localhost:5500/index.html` to make sure the page loads.
3. Find your PC’s local IP address (for example, `192.168.1.42`).
4. On your phone, open the browser and visit:
   - `http://<YOUR-PC-IP>:5500/index.html`
   - Example: `http://192.168.1.42:5500/index.html`
5. Make sure your phone and computer are on the same Wi-Fi network.

> Important: `localhost` or `127.0.0.1` on your phone refers to the phone itself, not the computer.

## Next Steps & Customization
- **Change Images**: You can drop your own photos into the `assets/images` folder and update the `src` attributes in the `<img src="...">` tags inside `index.html` (under the Gallery section).
- **Update the Animation**: Want a different Lottie animation? Visit [LottieFiles](https://lottiefiles.com/), grab a JSON file or URL, and update the `path` variable in `main.js` (under the "Lottie Animation Setup" section).
- **Backend Sync**: Configure `firebase-config.js` to turn on shared real-time notes, tasks, and Tic-Tac-Toe.

took you 3 weeks to get this done
 💕
