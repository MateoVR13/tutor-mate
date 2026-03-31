// API: Gestión de Contenido del Profesor
// GET  — Listar contenidos (filtro por grado)
// POST — Subir archivo + iniciar pipeline de análisis IA
import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import path from 'path';
import fs from 'fs';
import { isSupportedFileType, safeFileName } from '@/lib/file-extractor';
import { processContentAsync } from '@/lib/content-pipeline';

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin2025';
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads', 'teacher');

function verifyAdmin(request) {
    const auth = request.headers.get('Authorization') || '';
    const token = auth.replace('Bearer ', '');
    return token === ADMIN_PASSWORD;
}

// GET: Listar todos los contenidos
export async function GET(request) {
    if (!verifyAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const grade = searchParams.get('grade');

    const where = {};
    if (grade && grade !== 'all') {
        where.schoolGrade = parseInt(grade, 10);
    }

    const contents = await prisma.teacherContent.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
            _count: {
                select: {
                    questions: true,
                    results: true,
                },
            },
        },
    });

    return NextResponse.json({ contents });
}

// POST: Subir archivo y procesar
export async function POST(request) {
    if (!verifyAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    try {
        const formData = await request.formData();
        const file = formData.get('file');
        const title = formData.get('title') || 'Sin título';
        const topic = formData.get('topic') || 'General';
        const description = formData.get('description') || '';
        const schoolGrade = parseInt(formData.get('schoolGrade') || '11', 10);

        if (!file || typeof file === 'string') {
            return NextResponse.json({ error: 'No se proporcionó un archivo' }, { status: 400 });
        }

        // Verificar tipo
        const mimeType = file.type;
        if (!isSupportedFileType(mimeType)) {
            return NextResponse.json({
                error: `Tipo de archivo no soportado: ${mimeType}. Usa PDF o Word (.docx).`
            }, { status: 400 });
        }

        // Verificar tamaño (máx 10MB)
        const MAX_SIZE = 10 * 1024 * 1024;
        if (file.size > MAX_SIZE) {
            return NextResponse.json({ error: 'El archivo excede 10MB' }, { status: 400 });
        }

        // Guardar archivo
        if (!fs.existsSync(UPLOADS_DIR)) {
            fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        }

        const fileName = safeFileName(file.name);
        const filePath = path.join(UPLOADS_DIR, fileName);
        const buffer = Buffer.from(await file.arrayBuffer());
        fs.writeFileSync(filePath, buffer);

        // Crear registro en BD con status "processing"
        const content = await prisma.teacherContent.create({
            data: {
                title,
                description,
                topic,
                fileName,
                filePath,
                fileSize: file.size,
                mimeType,
                schoolGrade,
                uploadedBy: 'admin',
                status: 'processing',
            },
        });

        // Pipeline asíncrono: extraer texto → analizar → generar preguntas
        // No bloqueamos la respuesta — el profesor ve estado "processing"
        processContentAsync(content.id, filePath, mimeType, fileName, schoolGrade).catch(err => {
            console.error(`[CONTENT-PIPELINE] Error procesando ${content.id}:`, err);
        });

        return NextResponse.json({
            success: true,
            content: {
                id: content.id,
                title: content.title,
                status: content.status,
            },
            message: 'Archivo subido. El análisis IA está en proceso...',
        });

    } catch (error) {
        console.error('[CONTENT-UPLOAD] Error:', error);
        return NextResponse.json({ error: 'Error al subir archivo: ' + error.message }, { status: 500 });
    }
}
