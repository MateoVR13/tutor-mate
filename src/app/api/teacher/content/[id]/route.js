// API: Detalle, edición y eliminación de contenido individual
// GET    — Detalle con preguntas
// PATCH  — Editar pregunta, aprobar/rechazar, agregar manual, regenerar
// DELETE — Eliminar contenido
import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import fs from 'fs';
import { processContentAsync } from '@/lib/content-pipeline';

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin2025';

function verifyAdmin(request) {
    const auth = request.headers.get('Authorization') || '';
    return auth.replace('Bearer ', '') === ADMIN_PASSWORD;
}

// GET: Detalle de un contenido con todas sus preguntas y stats
export async function GET(request, { params }) {
    if (!verifyAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { id } = await params;

    const content = await prisma.teacherContent.findUnique({
        where: { id },
        include: {
            questions: {
                orderBy: { createdAt: 'asc' },
            },
            results: {
                include: {
                    user: { select: { id: true, fullName: true, username: true, schoolGrade: true } },
                    answers: true,
                },
                orderBy: { completedAt: 'desc' },
            },
        },
    });

    if (!content) {
        return NextResponse.json({ error: 'Contenido no encontrado' }, { status: 404 });
    }

    // Parsear JSON fields
    const parsed = {
        ...content,
        keyConcepts: content.keyConcepts ? JSON.parse(content.keyConcepts) : null,
        questions: content.questions.map(q => ({
            ...q,
            options: JSON.parse(q.options),
        })),
        results: content.results.map(r => ({
            ...r,
            aiAnalysis: r.aiAnalysis ? JSON.parse(r.aiAnalysis) : null,
            aiDiagnosis: r.aiDiagnosis ? JSON.parse(r.aiDiagnosis) : null,
        })),
    };

    return NextResponse.json({ content: parsed });
}

// PATCH: Editar preguntas (aprobar, rechazar, editar, agregar manual, regenerar)
export async function PATCH(request, { params }) {
    if (!verifyAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { action } = body;

    if (action === 'approve_question') {
        const { questionId } = body;
        await prisma.contentQuestion.update({
            where: { id: questionId },
            data: { isApproved: true },
        });
        return NextResponse.json({ success: true });

    } else if (action === 'reject_question') {
        const { questionId } = body;
        await prisma.contentQuestion.delete({ where: { id: questionId } });
        return NextResponse.json({ success: true });

    } else if (action === 'edit_question') {
        const { questionId, text, options, correctOption, explanation, difficulty } = body;
        await prisma.contentQuestion.update({
            where: { id: questionId },
            data: {
                text: text || undefined,
                options: options ? JSON.stringify(options) : undefined,
                correctOption: correctOption || undefined,
                explanation: explanation || undefined,
                difficulty: difficulty || undefined,
                isApproved: true,
            },
        });
        return NextResponse.json({ success: true });

    } else if (action === 'add_manual_question') {
        const { text, options, correctOption, topic, difficulty, explanation } = body;
        const question = await prisma.contentQuestion.create({
            data: {
                contentId: id,
                text,
                options: JSON.stringify(options),
                correctOption: correctOption.toUpperCase(),
                topic: topic || 'General',
                difficulty: difficulty || 'media',
                explanation: explanation || '',
                isApproved: true,
                isManual: true,
            },
        });
        return NextResponse.json({ success: true, question: { ...question, options: JSON.parse(question.options) } });

    } else if (action === 'approve_all') {
        await prisma.contentQuestion.updateMany({
            where: { contentId: id },
            data: { isApproved: true },
        });
        return NextResponse.json({ success: true });

    } else if (action === 'regenerate_questions') {
        // ═══════════════════════════════════════
        // REGENERAR PREGUNTAS IA
        // Elimina preguntas generadas por IA (conserva manuales)
        // y re-ejecuta el pipeline completo
        // ═══════════════════════════════════════
        const content = await prisma.teacherContent.findUnique({ where: { id } });
        if (!content) {
            return NextResponse.json({ error: 'Contenido no encontrado' }, { status: 404 });
        }

        // Contar preguntas manuales que se preservan
        const manualCount = await prisma.contentQuestion.count({
            where: { contentId: id, isManual: true },
        });

        // Obtener IDs de preguntas IA para eliminar sus respuestas asociadas
        const aiQuestions = await prisma.contentQuestion.findMany({
            where: { contentId: id, isManual: false },
            select: { id: true },
        });
        const aiQuestionIds = aiQuestions.map(q => q.id);

        // Primero eliminar respuestas de estudiantes vinculadas a preguntas IA
        if (aiQuestionIds.length > 0) {
            await prisma.contentDiagnosticAnswer.deleteMany({
                where: { questionId: { in: aiQuestionIds } },
            });
        }

        // Ahora eliminar SOLO preguntas generadas por IA
        const deleted = await prisma.contentQuestion.deleteMany({
            where: { contentId: id, isManual: false },
        });

        console.log(`[REGENERATE] Eliminadas ${deleted.count} preguntas IA. Conservadas ${manualCount} preguntas manuales.`);

        // Cambiar estado a "processing"
        await prisma.teacherContent.update({
            where: { id },
            data: { status: 'processing' },
        });

        // Re-ejecutar pipeline asíncrono usando el texto ya extraído
        processContentAsync(
            id,
            content.filePath,
            content.mimeType,
            content.fileName,
            content.schoolGrade,
            content.extractedText // Reutilizar texto extraído para no re-procesar el archivo
        ).catch(err => {
            console.error(`[REGENERATE] Error en pipeline:`, err);
        });

        return NextResponse.json({
            success: true,
            message: `Se eliminaron ${deleted.count} preguntas IA. Generando nuevas preguntas...`,
            manualPreserved: manualCount,
        });
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
}

// DELETE: Eliminar contenido y archivo
export async function DELETE(request, { params }) {
    if (!verifyAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const content = await prisma.teacherContent.findUnique({ where: { id } });

    if (!content) {
        return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
    }

    // Eliminar archivo físico
    try {
        if (fs.existsSync(content.filePath)) {
            fs.unlinkSync(content.filePath);
        }
    } catch (e) {
        console.warn('No se pudo eliminar archivo:', e.message);
    }

    // Eliminar de BD (cascade borra questions, results, answers)
    await prisma.teacherContent.delete({ where: { id } });

    return NextResponse.json({ success: true });
}
