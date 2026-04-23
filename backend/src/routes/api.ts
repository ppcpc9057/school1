import { Router } from 'express';
import { prisma } from '../utils/db';
import { authenticate, authorizeRoles, AuthRequest } from '../middleware/auth';

const router = Router();

// ==========================================
// SCHOOLS (Public & Admin)
// ==========================================

// Get all schools (for discovery page)
router.get('/schools', async (req, res) => {
  try {
    const schools = await prisma.school.findMany({
      select: { id: true, name: true, address: true, inviteCode: true }
    });
    res.json(schools);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch schools' });
  }
});

// Create a new school (public — used during first-admin registration)
router.post('/schools', async (req, res) => {
  try {
    const { name, address } = req.body;
    if (!name) return res.status(400).json({ error: 'School name is required' });

    const school = await prisma.school.create({
      data: { name, address: address || '' }
    });
    res.status(201).json(school);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create school' });
  }
});

// Look up a school by its invite code
router.get('/schools/code/:code', async (req, res) => {
  try {
    const school = await prisma.school.findUnique({
      where: { inviteCode: req.params.code },
      select: { id: true, name: true, address: true, inviteCode: true }
    });
    if (!school) return res.status(404).json({ error: 'Invalid invite code' });
    res.json(school);
  } catch (err) {
    res.status(500).json({ error: 'Failed to look up invite code' });
  }
});

// Get the current admin's school info (including invite code)
router.get('/schools/mine', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const school = await prisma.school.findUnique({
      where: { id: req.user!.schoolId }
    });
    res.json(school);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch school info' });
  }
});

// ==========================================
// CLASSES (Admin)
// ==========================================

// Get all classes for the admin's school
router.get('/classes', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const classes = await prisma.class.findMany({
      where: { schoolId: req.user!.schoolId },
      include: { subjects: { include: { teacher: { select: { name: true, id: true } } } } }
    });
    res.json(classes);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch classes' });
  }
});

// Create a class in the admin's school
router.post('/classes', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const { name } = req.body;
    const newClass = await prisma.class.create({
      data: { name, schoolId: req.user!.schoolId }
    });
    res.json(newClass);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create class' });
  }
});

// ==========================================
// SUBJECTS (Admin)
// ==========================================

router.post('/subjects', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const { name, classId, teacherId } = req.body;
    const subject = await prisma.subject.create({
      data: { name, classId, teacherId }
    });
    res.json(subject);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create subject' });
  }
});

// Get all teachers in the admin's school (for assigning subjects)
router.get('/users/teachers', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const teachers = await prisma.user.findMany({
      where: { schoolId: req.user!.schoolId, role: 'TEACHER' },
      select: { id: true, name: true, email: true }
    });
    res.json(teachers);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch teachers' });
  }
});

// ==========================================
// TEACHER APIs
// ==========================================

// Get subjects assigned to the logged-in teacher
router.get('/subjects/mine', authenticate, authorizeRoles('TEACHER'), async (req: AuthRequest, res) => {
  try {
    const subjects = await prisma.subject.findMany({
      where: { teacherId: req.user!.userId },
      include: { class: { select: { name: true } } }
    });
    res.json(subjects);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch subjects' });
  }
});

// Create a lesson
router.post('/lessons', authenticate, authorizeRoles('TEACHER'), async (req: AuthRequest, res) => {
  try {
    const { subjectId, topic, content, attachments } = req.body;

    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, teacherId: req.user!.userId }
    });

    if (!subject) {
      return res.status(403).json({ error: 'You do not teach this subject' });
    }

    const lesson = await prisma.lesson.create({
      data: { subjectId, topic, content, attachments }
    });
    res.json(lesson);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create lesson' });
  }
});

// Get lessons for the logged-in teacher
router.get('/lessons/mine', authenticate, authorizeRoles('TEACHER'), async (req: AuthRequest, res) => {
  try {
    const lessons = await prisma.lesson.findMany({
      where: { subject: { teacherId: req.user!.userId } },
      include: { subject: { select: { name: true, class: { select: { name: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 20
    });
    res.json(lessons);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch lessons' });
  }
});

// Create a task
router.post('/tasks', authenticate, authorizeRoles('TEACHER'), async (req: AuthRequest, res) => {
  try {
    const { subjectId, title, description, type, startDate, dueDate } = req.body;

    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, teacherId: req.user!.userId }
    });

    if (!subject) {
      return res.status(403).json({ error: 'You do not teach this subject' });
    }

    const task = await prisma.task.create({
      data: {
        subjectId,
        title,
        description,
        type,
        startDate: new Date(startDate),
        dueDate: new Date(dueDate)
      }
    });
    res.json(task);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create task' });
  }
});

// Get tasks for the logged-in teacher
router.get('/tasks/mine', authenticate, authorizeRoles('TEACHER'), async (req: AuthRequest, res) => {
  try {
    const tasks = await prisma.task.findMany({
      where: { subject: { teacherId: req.user!.userId } },
      include: { subject: { select: { name: true, class: { select: { name: true } } } } },
      orderBy: { dueDate: 'asc' }
    });
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch tasks' });
  }
});

// ==========================================
// STUDENT APIs
// ==========================================

router.get('/lessons/daily', authenticate, authorizeRoles('STUDENT'), async (req: AuthRequest, res) => {
  try {
    const { date } = req.query;
    const queryDate = date ? new Date(date as string) : new Date();

    const startOfDay = new Date(queryDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(queryDate);
    endOfDay.setHours(23, 59, 59, 999);

    const classes = await prisma.class.findMany({
      where: { students: { some: { id: req.user!.userId } } },
      include: {
        subjects: {
          include: {
            lessons: {
              where: { date: { gte: startOfDay, lte: endOfDay } },
              orderBy: { date: 'asc' }
            }
          }
        }
      }
    });

    res.json(classes);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch daily lessons' });
  }
});

router.get('/tasks', authenticate, authorizeRoles('STUDENT'), async (req: AuthRequest, res) => {
  try {
    const classes = await prisma.class.findMany({
      where: { students: { some: { id: req.user!.userId } } },
      select: { subjects: { select: { id: true } } }
    });

    const subjectIds = classes.flatMap(c => c.subjects.map(s => s.id));

    const tasks = await prisma.task.findMany({
      where: { subjectId: { in: subjectIds }, dueDate: { gte: new Date() } },
      orderBy: { dueDate: 'asc' },
      include: { subject: true }
    });

    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch tasks' });
  }
});

// ==========================================
// EVALUATION API (Anonymous)
// ==========================================

router.post('/evaluations', async (req, res) => {
  try {
    const { schoolId, clarityScore, organizationScore, qualityScore, comments } = req.body;
    const evaluation = await prisma.evaluation.create({
      data: { schoolId, clarityScore, organizationScore, qualityScore, comments }
    });
    res.json({ message: 'Evaluation submitted anonymously', id: evaluation.id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit evaluation' });
  }
});

export default router;
