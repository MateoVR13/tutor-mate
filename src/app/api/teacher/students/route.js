import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../auth/[...nextauth]/route';
import { assignStudent, getTeacherStudents, unassignStudent } from '@/lib/agents/message-agent';

/**
 * GET /api/teacher/students
 * Listar estudiantes asignados al profesor
 */
export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session) {
            return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
        }
        if (session.user.role !== 'teacher') {
            return NextResponse.json({ error: 'Solo profesores pueden acceder' }, { status: 403 });
        }

        const students = await getTeacherStudents(session.user.id);
        return NextResponse.json({ students });
    } catch (error) {
        console.error('[API] Error listando estudiantes:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

/**
 * POST /api/teacher/students
 * Asignar estudiante al profesor
 * Body: { identifier: string } (username o email del estudiante)
 */
export async function POST(request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) {
            return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
        }
        if (session.user.role !== 'teacher') {
            return NextResponse.json({ error: 'Solo profesores pueden asignar estudiantes' }, { status: 403 });
        }

        const { identifier } = await request.json();
        if (!identifier) {
            return NextResponse.json({ error: 'Username o email del estudiante requerido' }, { status: 400 });
        }

        const result = await assignStudent(session.user.id, identifier.trim());
        return NextResponse.json(result, { status: 201 });
    } catch (error) {
        console.error('[API] Error asignando estudiante:', error);
        return NextResponse.json({ error: error.message }, { status: 400 });
    }
}

/**
 * DELETE /api/teacher/students
 * Desasignar estudiante
 * Body: { studentId: string }
 */
export async function DELETE(request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) {
            return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
        }
        if (session.user.role !== 'teacher') {
            return NextResponse.json({ error: 'Solo profesores pueden desasignar estudiantes' }, { status: 403 });
        }

        const { studentId } = await request.json();
        if (!studentId) {
            return NextResponse.json({ error: 'studentId requerido' }, { status: 400 });
        }

        await unassignStudent(session.user.id, studentId);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('[API] Error desasignando estudiante:', error);
        return NextResponse.json({ error: error.message }, { status: 400 });
    }
}
