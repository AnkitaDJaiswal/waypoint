-- In plain words: the front door of the Mac app.
-- Double-click Waypoint: it turns the server on and opens Waypoint in your browser.
-- Click the Dock icon again: it opens the page again.
-- Quit Waypoint (Dock, right-click, Quit): it turns the server off.
--
-- This is a "stay open" AppleScript app, so it keeps an icon in the Dock while Waypoint runs.
-- The real work is done by waypoint-server.sh, which sits next to it inside the app.

property appUrl : "http://localhost:8765"

on serverScript()
	return quoted form of (POSIX path of (path to me) & "Contents/Resources/waypoint-server.sh")
end serverScript

on run
	try
		do shell script serverScript() & " start"
	on error errorText
		display dialog "Waypoint could not start." & return & return & errorText & return & return & "The full log is in ~/Waypoint/logs/waypoint.log" buttons {"OK"} default button "OK" with icon stop with title "Waypoint"
		quit
		return
	end try
	openPage()
end run

-- Clicking the Dock icon (or double-clicking the app) while it already runs.
on reopen
	openPage()
end reopen

on openPage()
	do shell script "open " & quoted form of appUrl
end openPage

-- Nothing to do in the background; check in rarely so the app uses no power.
on idle
	return 3600
end idle

on quit
	try
		do shell script serverScript() & " stop"
	end try
	continue quit
end quit
