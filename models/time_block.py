from odoo import models, fields, api, _
from odoo.exceptions import UserError


class TimeBlockCategory(models.Model):
    _name = "time.block.category"
    _description = "Time Block Category"

    name = fields.Char(required=True)
    color = fields.Integer()


class TimeBlock(models.Model):
    _name = "time.block"
    _description = "Time Block Task"
    _inherit = ["mail.thread", "mail.activity.mixin"]
    _order = "start_datetime desc"

    name = fields.Char(string="Title", required=True, tracking=True)
    description = fields.Html(string="Description")
    link = fields.Char(string="Link")
    category_id = fields.Many2one("time.block.category", string="Category")
    start_datetime = fields.Datetime(string="Start", required=True, tracking=True)
    end_datetime = fields.Datetime(string="End", required=True, tracking=True)
    planned_duration = fields.Float(
        string="Planned Duration (mins)",
        compute="_compute_planned_duration",
        store=True,
    )
    actual_duration = fields.Float(
        string="Actual Duration (mins)",
        compute="_compute_actual_duration",
        store=True,
        help="Sum of all Pomodoro session durations",
    )
    state = fields.Selection(
        [
            ("todo", "To Do"),
            ("in_progress", "In Progress"),
            ("done", "Done"),
            ("cancel", "Cancelled"),
        ],
        default="todo",
        tracking=True,
    )
    pomodoro_ids = fields.One2many(
        "pomodoro.session", "time_block_id", string="Pomodoro Sessions"
    )

    @api.depends("start_datetime", "end_datetime")
    def _compute_planned_duration(self):
        for rec in self:
            if rec.start_datetime and rec.end_datetime:
                delta = rec.end_datetime - rec.start_datetime
                rec.planned_duration = round(delta.total_seconds() / 60.0, 2)
            else:
                rec.planned_duration = 0.0

    @api.depends("pomodoro_ids.duration")
    def _compute_actual_duration(self):
        for rec in self:
            rec.actual_duration = sum(rec.pomodoro_ids.mapped("duration"))

    @api.constrains("start_datetime", "end_datetime")
    def _check_dates(self):
        for rec in self:
            if rec.end_datetime <= rec.start_datetime:
                raise UserError(_("End time must be after start time."))

    def action_mark_done(self):
        for rec in self:
            if rec.state != "done":
                rec.state = "done"
        return True

    def write(self, vals):
        res = super().write(vals)
        if "start_datetime" in vals or "end_datetime" in vals:
            self._compute_planned_duration()
        return res
