# models/pomodoro.py

from odoo import models, fields, api
from datetime import datetime


class PomodoroSession(models.Model):
    _name = "pomodoro.session"
    _description = "Pomodoro Session"

    name = fields.Char(string="Name")
    time_block_id = fields.Many2one(
        "time.block", string="Time Block", ondelete="cascade"
    )
    start_time = fields.Datetime()
    end_time = fields.Datetime()
    duration = fields.Float(string="Duration (mins)")
    is_break = fields.Boolean(default=False)
    user_id = fields.Many2one(
        "res.users", string="User", default=lambda self: self.env.user
    )
    state = fields.Selection(
        [
            ("draft", "Draft"),
            ("running", "Running"),
            ("done", "Completed"),
            ("cancelled", "Cancelled"),
        ],
        default="draft",
    )

    def action_start(self):
        return {
            "type": "ir.actions.client",
            "tag": "display_notification",
            "params": {
                "title": "Info",
                "message": "Session started.",
                "type": "info",
                "sticky": False,
            },
        }
