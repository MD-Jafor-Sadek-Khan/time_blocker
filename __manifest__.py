{
    "name": "Time Blocker (Pomodoro + Calendar) - Community (Odoo 17)",
    "version": "17.0.1.0.0",
    "summary": "Time-blocking tasks, calendar view, Pomodoro timer, categories, and charts.",
    "author": "Jafor",
    "category": "Productivity",
    "license": "LGPL-3",
    "depends": ["base", "web", "mail", "calendar"],
    "data": [
        "security/ir.model.access.csv",
        "views/time_block_views.xml",
    ],
    "assets": {
        "web.assets_backend": [
            "/time_blocker/static/src/js/pomodoro.js",
            "/time_blocker/static/src/css/pomodoro.css",
        ]
    },
    "installable": True,
    "application": True,
    "auto_install": False,
}
