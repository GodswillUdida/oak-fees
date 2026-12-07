
'use server';

import { revalidatePath } from 'next/cache';
import {
    Prisma,
    AuditAction,
} from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/auth';
import { createAuditLog } from '@/lib/audit';

export interface FeeActionState {
    success?: boolean;
    message?: string;
}

const FEE_TYPES = ['SCHOOL_FEES', 'STUDY_MATERIAL'] as const;
const SEMESTERS = ['FIRST', 'SECOND'] as const;
const LEVELS = ['ND1', 'ND2', 'HND1', 'HND2'] as const;
const DEPARTMENTS = ['COM', 'BUS', 'ACC', 'MKT'] as const;

type FeeInput = {
    name: string;
    type: (typeof FEE_TYPES)[number];
    amount: Prisma.Decimal;
    session: string;
    semester: (typeof SEMESTERS)[number];
    level: (typeof LEVELS)[number];
    department: (typeof DEPARTMENTS)[number] | null;
};

function parseFeeInput(formData: FormData): FeeInput | string {
    const name = String(formData.get('name') ?? '').trim();
    const type = String(formData.get('type') ?? '');
    const amountValue = String(formData.get('amount') ?? '').trim();
    const session = String(formData.get('session') ?? '').trim();
    const semester = String(formData.get('semester') ?? '');
    const level = String(formData.get('level') ?? '');
    const departmentValue = String(formData.get('department') ?? '');

    if (!name || name.length > 100) {
        return 'Enter a fee name between 1 and 100 characters.';
    }

    if (!FEE_TYPES.includes(type as FeeInput['type'])) {
        return 'Select a valid fee type.';
    }

    if (!/^\d{1,9}(\.\d{1,2})?$/.test(amountValue)) {
        return 'Enter a valid amount with no more than two decimal places.';
    }

    const amount = new Prisma.Decimal(amountValue);

    if (!amount.isFinite() || amount.lte(0)) {
        return 'Fee amount must be greater than zero.';
    }

    if (!session || session.length > 20) {
        return 'Enter a valid academic session.';
    }

    if (!SEMESTERS.includes(semester as FeeInput['semester'])) {
        return 'Select a valid semester.';
    }

    if (!LEVELS.includes(level as FeeInput['level'])) {
        return 'Select a valid academic level.';
    }

    const department = departmentValue || null;

    if (
        department !== null &&
        !DEPARTMENTS.includes(department as FeeInput['department'] & string)
    ) {
        return 'Select a valid department.';
    }

    return {
        name,
        type: type as FeeInput['type'],
        amount,
        session,
        semester: semester as FeeInput['semester'],
        level: level as FeeInput['level'],
        department: department as FeeInput['department'],
    };
}

async function hasDuplicateFee(
    input: FeeInput,
    excludeId?: string,
    db: Prisma.TransactionClient = prisma as unknown as Prisma.TransactionClient,
) {
    return db.feeItem.findFirst({
        where: {
            session: input.session,
            semester: input.semester,
            level: input.level as Prisma.FeeItemWhereInput['level'],
            department: input.department,
            type: input.type,
            ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { id: true },
    });
}

function feeSnapshot(fee: {
    id: string;
    name: string;
    type: string;
    amount: Prisma.Decimal;
    session: string;
    semester: string;
    level: string;
    department: string | null;
    active: boolean;
}) {
    return {
        id: fee.id,
        name: fee.name,
        type: fee.type,
        amount: fee.amount.toString(),
        session: fee.session,
        semester: fee.semester,
        level: fee.level,
        department: fee.department,
        active: fee.active,
    };
}

function revalidateFeePages() {
    revalidatePath('/admin/fees');
    revalidatePath('/admin/students/new');
    revalidatePath('/admin');
    revalidatePath('/admin/audit-logs');
}


export async function createFeeItemAction(
    _previousState: FeeActionState,
    formData: FormData,
): Promise<FeeActionState> {
    const admin = await requireRole(['ADMIN']);

    const input = parseFeeInput(formData);

    if (typeof input === 'string') {
        return { message: input };
    }

    try {
        let invoiceCount = 0;

        await prisma.$transaction(async (tx) => {
            const duplicate = await hasDuplicateFee(input, undefined, tx);

            if (duplicate) {
                throw new Error('DUPLICATE_FEE');
            }

            const fee = await tx.feeItem.create({
                data: {
                    ...input,
                    level: input.level as Prisma.FeeItemCreateInput['level'],
                    active: true,
                },
            });

            const students = await tx.student.findMany({
                where: {
                    level: fee.level,
                    ...(fee.department
                        ? { department: fee.department }
                        : {}),
                },
                select: { id: true },
            });

            if (students.length > 0) {
                const result = await tx.invoice.createMany({
                    data: students.map((student) => ({
                        studentId: student.id,
                        feeItemId: fee.id,
                        session: fee.session,
                        semester: fee.semester,
                        amountDue: fee.amount,
                    })),
                    skipDuplicates: true,
                });

                invoiceCount = result.count;
            }

            await createAuditLog(
                {
                    action: AuditAction.FEE_CREATED,
                    entityType: 'FeeItem',
                    entityId: fee.id,
                    actorId: admin.id,
                    description: `Created fee item: ${fee.name}`,
                    after: {
                        ...feeSnapshot(fee),
                        invoicesGenerated: invoiceCount,
                    },
                    metadata: {
                        matchingStudents: students.length,
                        invoicesGenerated: invoiceCount,
                    },
                },
                tx,
            );
        });

        revalidateFeePages();
        revalidatePath('/student');

        return {
            success: true,
            message: `Fee item created successfully. ${invoiceCount} invoice(s) generated for existing students.`,
        };
    } catch (error) {
        if (error instanceof Error && error.message === 'DUPLICATE_FEE') {
            return {
                message: 'A fee item with this type, session, semester, level and department already exists.',
            };
        }

        console.error('[CREATE_FEE_ITEM_ERROR]', error);

        return {
            message: 'Unable to create fee item. Please try again.',
        };
    }
}

export async function updateFeeItemAction(
    _previousState: FeeActionState,
    formData: FormData,
): Promise<FeeActionState> {
    const admin = await requireRole(['ADMIN']);

    const id = String(formData.get('id') ?? '').trim();

    if (!id) {
        return { message: 'Invalid fee item.' };
    }

    const input = parseFeeInput(formData);

    if (typeof input === 'string') {
        return { message: input };
    }

    try {
        await prisma.$transaction(async (tx) => {
            const existing = await tx.feeItem.findUnique({
                where: { id },
            });

            if (!existing) {
                throw new Error('FEE_NOT_FOUND');
            }

            const invoiceCount = await tx.invoice.count({
                where: { feeItemId: id },
            });

            if (
                invoiceCount > 0 &&
                (
                    existing.name !== input.name ||
                    existing.type !== input.type ||
                    existing.session !== input.session ||
                    existing.semester !== input.semester ||
                    existing.level !== input.level ||
                    existing.department !== input.department
                )
            ) {
                throw new Error('FEE_CLASSIFICATION_LOCKED');
            }

            const duplicate = await hasDuplicateFee(input, id, tx);

            if (duplicate) {
                throw new Error('DUPLICATE_FEE');
            }

            const updated = await tx.feeItem.update({
                where: { id },
                data: {
                    ...input,
                    level: input.level as Prisma.FeeItemUpdateInput['level'],
                },
            });

            await createAuditLog(
                {
                    action: AuditAction.FEE_UPDATED,
                    entityType: 'FeeItem',
                    entityId: updated.id,
                    actorId: admin.id,
                    description: `Updated fee item: ${updated.name}`,
                    before: feeSnapshot(existing),
                    after: feeSnapshot(updated),
                },
                tx,
            );
        });

        revalidateFeePages();

        return {
            success: true,
            message: 'Fee item updated successfully. Existing invoices were not changed.',
        };
    } catch (error) {
        if (error instanceof Error) {
            switch (error.message) {
                case 'FEE_NOT_FOUND':
                    return { message: 'Fee item not found.' };

                case 'FEE_CLASSIFICATION_LOCKED':
                    return {
                        message: 'This fee item already has invoices. Its name and classification cannot be changed.',
                    };

                case 'DUPLICATE_FEE':
                    return {
                        message: 'Another fee item already uses this type, session, semester, level and department.',
                    };
            }
        }

        console.error('[UPDATE_FEE_ITEM_ERROR]', error);

        return {
            message: 'Unable to update fee item. Please try again.',
        };
    }
}

export async function toggleFeeItemAction(
    _previousState: FeeActionState,
    formData: FormData,
): Promise<FeeActionState> {
    const admin = await requireRole(['ADMIN']);

    const id = String(formData.get('id') ?? '').trim();

    if (!id) {
        return { message: 'Invalid fee item.' };
    }

    try {
        let activated = false;

        await prisma.$transaction(async (tx) => {
            const item = await tx.feeItem.findUnique({
                where: { id },
            });

            if (!item) {
                throw new Error('FEE_NOT_FOUND');
            }

            const updated = await tx.feeItem.update({
                where: { id },
                data: { active: !item.active },
            });

            activated = updated.active;

            await createAuditLog(
                {
                    action: AuditAction.FEE_STATUS_CHANGED,
                    entityType: 'FeeItem',
                    entityId: updated.id,
                    actorId: admin.id,
                    description: `Fee item ${updated.name} was ${updated.active ? 'activated' : 'deactivated'}`,
                    before: {
                        active: item.active,
                    },
                    after: {
                        active: updated.active,
                    },
                },
                tx,
            );
        });

        revalidateFeePages();

        return {
            success: true,
            message: `Fee item ${activated ? 'activated' : 'deactivated'} successfully.`,
        };
    } catch (error) {
        if (error instanceof Error && error.message === 'FEE_NOT_FOUND') {
            return { message: 'Fee item not found.' };
        }

        console.error('[TOGGLE_FEE_ITEM_ERROR]', error);

        return {
            message: 'Unable to update fee item status.',
        };
    }
}


export async function generateMissingInvoicesAction(
    _previousState: FeeActionState,
    formData: FormData,
): Promise<FeeActionState> {
    const admin = await requireRole(['ADMIN']);

    const id = String(formData.get('id') ?? '').trim();

    if (!id) {
        return { message: 'Invalid fee item.' };
    }

    try {
        let generatedCount = 0;
        let matchingStudents = 0;

        await prisma.$transaction(async (tx) => {
            const fee = await tx.feeItem.findUnique({
                where: { id },
            });

            if (!fee) {
                throw new Error('FEE_NOT_FOUND');
            }

            if (!fee.active) {
                throw new Error('FEE_INACTIVE');
            }

            const students = await tx.student.findMany({
                where: {
                    level: fee.level,
                    ...(fee.department
                        ? { department: fee.department }
                        : {}),
                },
                select: { id: true },
            });

            matchingStudents = students.length;

            if (students.length === 0) {
                return;
            }

            const result = await tx.invoice.createMany({
                data: students.map((student) => ({
                    studentId: student.id,
                    feeItemId: fee.id,
                    session: fee.session,
                    semester: fee.semester,
                    amountDue: fee.amount,
                })),
                skipDuplicates: true,
            });

            generatedCount = result.count;

            if (generatedCount > 0) {
                await createAuditLog(
                    {
                        action: AuditAction.INVOICES_GENERATED,
                        entityType: 'FeeItem',
                        entityId: fee.id,
                        actorId: admin.id,
                        description: `Generated ${generatedCount} missing invoice(s) for ${fee.name}`,
                        metadata: {
                            matchingStudents,
                            invoicesGenerated: generatedCount,
                            session: fee.session,
                            semester: fee.semester,
                            level: fee.level,
                            department: fee.department,
                        },
                    },
                    tx,
                );
            }
        });

        revalidatePath('/admin/fees');
        revalidatePath('/admin/students');
        revalidatePath('/admin');
        revalidatePath('/student');

        return {
            success: true,
            message: generatedCount > 0
                ? `${generatedCount} missing invoice(s) generated successfully.`
                : `No missing invoices found. ${matchingStudents} matching student(s) already have this invoice.`,
        };
    } catch (error) {
        if (error instanceof Error) {
            if (error.message === 'FEE_NOT_FOUND') {
                return { message: 'Fee item not found.' };
            }

            if (error.message === 'FEE_INACTIVE') {
                return {
                    message: 'Activate this fee item before generating invoices.',
                };
            }
        }

        console.error('[GENERATE_MISSING_INVOICES_ERROR]', error);

        return {
            message: 'Unable to generate missing invoices. Please try again.',
        };
    }
}

