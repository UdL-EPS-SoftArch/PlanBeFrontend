"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { UsersService } from "@/api/userApi";
import { InterestService } from "@/api/interestApi";
import { ReviewService } from "@/api/reviewApi";
import { RatingSummary } from "@/components/reviews/RatingSummary";
import type { AverageRating } from "@/types/review";
import { clientAuthProvider } from "@/lib/authProvider";
import { TEXT_LIMITS } from "@/lib/textLimits";
import { User, UserFormData, hasRole } from "@/types/user";
import { Interest } from "@/types/interest";
import Link from "next/link";
import { RequireAuth } from "@/components/common/RequireAuth";
import { FieldCharacterCount } from "@/components/common/FieldCharacterCount";
import { PageContainer } from "@/components/common/PageContainer";
import { LoadingState } from "@/components/common/LoadingState";
import { ErrorState } from "@/components/common/ErrorState";
import { getErrorMessage, HalError } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, CheckCircle } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { BlockButton } from "@/components/users/BlockButton";
import { ReportDialog } from "@/components/moderation/ReportDialog";

export default function UserDetailPage() {
    return (
        <RequireAuth>
            <UserDetail />
        </RequireAuth>
    );
}

function UserDetail() {
    const params = useParams();
    const searchParams = useSearchParams();
    const userId = params?.id as string;

    const [user, setUser] = useState<User | null>(null);
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<unknown>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [ageError, setAgeError] = useState<string | null>(null);
    const [availableInterests, setAvailableInterests] = useState<Interest[]>([]);
    const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
    const [averageRating, setAverageRating] = useState<AverageRating | null>(null);

    const { register, control, handleSubmit, reset, formState: { errors }, watch } = useForm<UserFormData>({
        defaultValues: {
            username: '',
            email: '',
            displayName: '',
            bio: '',
            city: '',
            avatarUrl: '',
            birthDate: '',
            gender: '',
        }
    });

    const [showPersonalData, setShowPersonalData] = useState(user?.showPersonalData ?? true);
const [avatarLoadError, setAvatarLoadError] = useState(false);

    const birthDate = watch('birthDate');

    // Calculate age and validate minimum age
    const calculateAge = (dateString: string | undefined): number | null => {
        if (!dateString) return null;
        try {
            const birthDateObj = new Date(dateString);
            const today = new Date();
            let age = today.getFullYear() - birthDateObj.getFullYear();
            const monthDiff = today.getMonth() - birthDateObj.getMonth();
            if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDateObj.getDate())) {
                age--;
            }
            return age;
        } catch {
            return null;
        }
    };

    const currentAge = calculateAge(birthDate);

    // Validate minimum age on birth date change
    useEffect(() => {
        if (currentAge !== null && currentAge < 18) {
            setAgeError('Debes tener al menos 18 años.');
        } else {
            setAgeError(null);
        }
    }, [currentAge]);

    // Stable instances: they are effect dependencies, and new ones on every render re-ran the
    // loading effect forever (an endless stream of requests to the backend).
    const usersService = useMemo(() => new UsersService(clientAuthProvider()), []);
    const interestService = useMemo(() => new InterestService(clientAuthProvider()), []);
    const reviewService = useMemo(() => new ReviewService(clientAuthProvider()), []);

    useEffect(() => {
        let active = true;
        const loadUser = async () => {
            try {
                const data = await usersService.getUserById(userId);
                if (active) {
                    setUser(data);
                    setShowPersonalData(data.showPersonalData ?? true);
                    reset({
                        username: data.username || '',
                        email: data.email || '',
                        displayName: data.displayName || '',
                        bio: data.bio || '',
                        city: data.city || '',
                        avatarUrl: data.avatarUrl || '',
                        birthDate: data.birthDate || '',
                        gender: data.gender || '',
                    });

                    // Load user interests
                    const userInterests = await usersService.getUserInterests(userId);
                    if (active) setSelectedInterests(userInterests);
                }
            } catch (err) {
                console.error(err);
                if (active) setLoadError(err);
            } finally {
                if (active) setLoading(false);
            }
        };

        const loadInterests = async () => {
            try {
                const interests = await interestService.getInterests();
                if (active) setAvailableInterests(interests);
            } catch (err) {
                console.error('Error loading interests:', err);
            }
        };

        const checkCurrentUser = async () => {
            try {
                const current = await usersService.getCurrentUser();
                if (active && current) {
                    setCurrentUser(current);
                }
            } catch (err) {
                console.error(err);
            }
        };


        const loadRating = async () => {
            try {
                const avg = await reviewService.getAverageByOrganizer(userId);
                if (active) setAverageRating(avg);
            } catch (err) {
                console.error('Error loading organizer rating:', err);
                if (active) setAverageRating({ averageRating: null, reviewCount: 0 });
            }
        };
        loadUser();
        loadRating();
        loadInterests();
        checkCurrentUser();

        return () => { active = false; };
    }, [userId, usersService, interestService, reviewService, reset]);

    // Show success message if updated param is present
    useEffect(() => {
        if (searchParams.get('updated') === '1') {
            setSuccessMessage('Perfil actualizado correctamente.');
            const timer = setTimeout(() => setSuccessMessage(null), 5000);
            return () => clearTimeout(timer);
        }
    }, [searchParams]);

    const canEdit = currentUser && (currentUser.username === userId || hasRole(currentUser, 'ROLE_ADMIN'));
    const canViewPersonalData = user?.showPersonalData !== false || canEdit;

    const onSubmit = async (data: UserFormData) => {

        setIsSaving(true);
        setErrorMessage(null);
        try {
            // Omit password (optional on profile update) and send null for empty enum/date fields:
            // the backend cannot coerce "" to `Gender`, and @NotBlank optional fields must be absent.
            const { password, ...submitData } = { ...data, showPersonalData, gender: data.gender || null, birthDate: data.birthDate || null };
            const { errors: validationErrors } = await usersService.updateUser(userId, submitData as UserFormData);
            if (validationErrors && Object.keys(validationErrors).length > 0) {
                setErrorMessage(Object.values(validationErrors).join(', '));
            } else {
                // Save interests
                try {
                    await usersService.setUserInterests(userId, selectedInterests);
                } catch (err) {
                    console.error('Error saving interests:', err);
                    setErrorMessage(`Se han guardado tus datos, pero no tus intereses: ${getErrorMessage(err)}`);
                }

                // Reload user and redirect with success param
                const updatedUser = await usersService.getUserById(userId);
                setUser(updatedUser);
                setShowPersonalData(updatedUser.showPersonalData ?? true);
                setIsEditing(false);
                window.history.replaceState({}, '', `?updated=1`);
                setSuccessMessage('Perfil actualizado correctamente.');
                setTimeout(() => setSuccessMessage(null), 5000);
            }
        } catch (err) {
            setErrorMessage(getErrorMessage(err, 'Error al actualizar el perfil'));
        } finally {
            setIsSaving(false);
        }
    };

    if (loading) {
        return (
            <PageContainer width="default">
                <LoadingState label="Cargando el perfil…" />
            </PageContainer>
        );
    }

    if (!user) {
        const missing = !loadError || (loadError instanceof HalError && loadError.status === 404);
        return (
            <PageContainer width="narrow" className="py-20">
                <ErrorState
                    title={missing ? "No hemos encontrado este perfil" : "No se ha podido cargar el perfil"}
                    message={missing ? "Puede que el nombre de usuario no sea correcto o que la cuenta ya no exista." : getErrorMessage(loadError)}
                    action={<Button asChild variant="outline"><Link href="/meetups">Ver quedadas</Link></Button>}
                />
            </PageContainer>
        );
    }

    // `/users/{id}` only links its interests; their names come from the catalogue loaded above.
    const interestNames = availableInterests
        .filter(interest => interest.uri && selectedInterests.includes(interest.uri))
        .map(interest => interest.name);
    const isProfileIncomplete = !user.displayName && !user.bio && !user.city && !user.avatarUrl;
    const displayAge = user.age && canViewPersonalData ? user.age : null;

    return (
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
            <div className="flex min-h-screen w-full max-w-3xl flex-col py-16 px-16 bg-white dark:bg-black">
                {successMessage && (
                    <Alert className="w-full mb-6 border-green-200 bg-green-50 dark:bg-green-900/20">
                        <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                        <AlertDescription className="text-green-800 dark:text-green-200" data-testid="success-message">
                            {successMessage}
                        </AlertDescription>
                    </Alert>
                )}

                {errorMessage && (
                    <Alert className="w-full mb-6 border-red-200 bg-red-50 dark:bg-red-900/20">
                        <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                        <AlertDescription className="text-red-800 dark:text-red-200">
                            {errorMessage}
                        </AlertDescription>
                    </Alert>
                )}

                {!isEditing ? (
                    // View mode
                    <div className="flex flex-col gap-8">
                        {/* Empty State */}
                        {isProfileIncomplete && canEdit && (
                            <Alert className="border-yellow-200 bg-yellow-50 dark:bg-yellow-900/20">
                                <AlertCircle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                                <AlertDescription className="text-yellow-800 dark:text-yellow-200">
                                    Tu perfil está incompleto. Complétalo para que otros usuarios puedan conocerte mejor.
                                </AlertDescription>
                            </Alert>
                        )}

                        {/* Avatar */}
                        {user.avatarUrl ? (
                            <div data-testid="profile-avatar" className="flex justify-center sm:justify-start">
                                <img
                                    src={user.avatarUrl}
                                    alt={user.displayName || user.username}
                                    className="h-24 w-24 rounded-full object-cover"
                                    onError={(e) => {
                                        (e.target as HTMLImageElement).style.display = 'none';
                                        setAvatarLoadError(true);
                                    }}
                                />
                                {avatarLoadError && (
                                    <div className="h-24 w-24 rounded-full bg-gray-300 dark:bg-gray-700 flex items-center justify-center">
                                        <span className="text-gray-600 dark:text-gray-400">No avatar</span>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div data-testid="profile-avatar" className="h-24 w-24 rounded-full bg-gray-300 dark:bg-gray-700 flex items-center justify-center">
                                <span className="text-gray-600 dark:text-gray-400">No avatar</span>
                            </div>
                        )}

                        {/* Display Name */}
                        <div>
                            <h1 className="text-2xl font-semibold">
                                <span data-testid="profile-display-name">
                                    {user.displayName || user.username}
                                </span>
                            </h1>
                        </div>

                        {/* Username */}
                        <div>
                            <p className="text-gray-600 dark:text-gray-400">@{user.username}</p>
                        </div>

                        {/* Moderation (RF-11): only on other users' profiles */}
                        {currentUser && currentUser.username !== user.username && (
                            <div data-testid="profile-moderation" className="flex flex-wrap items-center gap-2">
                                <BlockButton targetUsername={user.username} viewerUsername={currentUser.username} />
                                <ReportDialog targetUri={`/users/${user.username}`} targetLabel="a este usuario" />
                            </div>
                        )}

                        {/* Email */}
                        {user.email && (
                            <div>
                                <p className="text-gray-700 dark:text-gray-300">
                                    <strong>Email:</strong> {user.email}
                                </p>
                            </div>
                        )}

                        {/* Bio */}
                        {user.bio && (
                            <div>
                                <p className="text-gray-700 dark:text-gray-300">
                                    <strong>Bio:</strong> <span data-testid="profile-bio">{user.bio}</span>
                                </p>
                            </div>
                        )}

                        {/* City */}
                        {user.city && (
                            <div>
                                <p className="text-gray-700 dark:text-gray-300">
                                    <strong>City:</strong> <span data-testid="profile-city">{user.city}</span>
                                </p>
                            </div>
                        )}

                        {/* Age (only if visible) */}
                        {displayAge !== null && (
                            <div>
                                <p className="text-gray-700 dark:text-gray-300">
                                    <strong>Edad:</strong> <span data-testid="profile-age">{displayAge}</span> años
                                </p>
                            </div>
                        )}

                        {/* Gender (only if visible) */}
                        {user.gender && canViewPersonalData && (
                            <div>
                                <p className="text-gray-700 dark:text-gray-300">
                                    <strong>Género:</strong> <span data-testid="profile-gender">{formatGender(user.gender)}</span>
                                </p>
                            </div>
                        )}

                        {/* Interests as Badges */}

                        {/* Organizer rating */}
                        <div className="border-t pt-6">
                            <h2 className="text-lg font-semibold mb-3">Valoraciones como organizador</h2>
                            <RatingSummary average={averageRating} />
                        </div>
                        {interestNames.length > 0 && (
                            <div>
                                <p className="text-gray-700 dark:text-gray-300 font-semibold mb-2">Intereses:</p>
                                <div className="flex flex-wrap gap-2">
                                    {interestNames.map((interest) => (
                                        <span
                                            key={interest}
                                            className="px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-full text-sm"
                                            data-testid="interest-badge"
                                        >
                                            {interest}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Edit Button */}
                        {canEdit && (
                            <div className="pt-4">
                                <Button
                                    data-testid="edit-profile-button"
                                    onClick={() => setIsEditing(true)}
                                >
                                    Editar Perfil
                                </Button>
                            </div>
                        )}
                    </div>
                ) : (
                    // Edit mode
                    <form
                        onSubmit={handleSubmit(onSubmit)}
                        data-testid="profile-form"
                        className="space-y-6"
                    >
                        <h1 className="text-2xl font-semibold">Editar Perfil</h1>

                        {/* Display Name */}
                        <div>
                            <label htmlFor="displayName" className="block text-sm font-medium mb-2">
                                Nombre que se mostrará
                            </label>
                            <Input
                                id="displayName"
                                type="text"
                                placeholder="Tu nombre de perfil"
                                maxLength={TEXT_LIMITS.user.displayName}
                                aria-describedby="displayName-count"
                                {...register('displayName')}
                            />
                            <FieldCharacterCount control={control} name="displayName" id="displayName-count" limit={TEXT_LIMITS.user.displayName} className="mt-1" />
                            {errors.displayName && (
                                <p className="text-red-600 text-sm mt-1">{errors.displayName.message}</p>
                            )}
                        </div>

                        {/* Bio */}
                        <div>
                            <label htmlFor="bio" className="block text-sm font-medium mb-2">
                                Bio
                            </label>
                            <Textarea
                                id="bio"
                                placeholder="Cuéntanos sobre ti"
                                maxLength={TEXT_LIMITS.user.bio}
                                aria-describedby="bio-count"
                                {...register('bio')}
                                rows={4}
                            />
                            <FieldCharacterCount control={control} name="bio" id="bio-count" limit={TEXT_LIMITS.user.bio} className="mt-1" />
                            {errors.bio && (
                                <p className="text-red-600 text-sm mt-1">{errors.bio.message}</p>
                            )}
                        </div>

                        {/* City */}
                        <div>
                            <label htmlFor="city" className="block text-sm font-medium mb-2">
                                Ciudad
                            </label>
                            <Input
                                id="city"
                                type="text"
                                placeholder="Tu ciudad"
                                maxLength={TEXT_LIMITS.user.city}
                                aria-describedby="city-count"
                                {...register('city')}
                            />
                            <FieldCharacterCount control={control} name="city" id="city-count" limit={TEXT_LIMITS.user.city} className="mt-1" />
                            {errors.city && (
                                <p className="text-red-600 text-sm mt-1">{errors.city.message}</p>
                            )}
                        </div>

                        {/* Avatar URL */}
                        <div>
                            <label htmlFor="avatarUrl" className="block text-sm font-medium mb-2">
                                URL del Avatar
                            </label>
                            <Input
                                id="avatarUrl"
                                type="url"
                                placeholder="https://ejemplo.com/avatar.jpg"
                                maxLength={TEXT_LIMITS.user.avatarUrl}
                                aria-describedby="avatarUrl-count"
                                {...register('avatarUrl')}
                            />
                            <FieldCharacterCount control={control} name="avatarUrl" id="avatarUrl-count" limit={TEXT_LIMITS.user.avatarUrl} className="mt-1" />
                            {errors.avatarUrl && (
                                <p className="text-red-600 text-sm mt-1">{errors.avatarUrl.message}</p>
                            )}
                        </div>

                        {/* Birth Date */}
                        <div>
                            <label htmlFor="birthDate" className="block text-sm font-medium mb-2">
                                Fecha de Nacimiento
                            </label>
                            <Input
                                id="birthDate"
                                type="date"
                                {...register('birthDate')}
                            />
                            {ageError && (
                                <p className="text-red-600 text-sm mt-1">{ageError}</p>
                            )}
                            {currentAge !== null && currentAge >= 18 && (
                                <p className="text-gray-600 text-sm mt-1">Edad: {currentAge} años</p>
                            )}
                            {errors.birthDate && (
                                <p className="text-red-600 text-sm mt-1">{errors.birthDate.message}</p>
                            )}
                        </div>

                        {/* Gender */}
                        <div>
                            <label htmlFor="gender" className="block text-sm font-medium mb-2">
                                Género
                            </label>
                            <select
                                id="gender"
                                {...register('gender')}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                            >
                                <option value="">Selecciona tu género</option>
                                <option value="MALE">Hombre</option>
                                <option value="FEMALE">Mujer</option>
                                <option value="NON_BINARY">No binario</option>
                                <option value="UNDISCLOSED">Prefiero no decirlo</option>
                            </select>
                            {errors.gender && (
                                <p className="text-red-600 text-sm mt-1">{errors.gender.message}</p>
                            )}
                        </div>

                        {/* Privacy Settings */}
                        <div className="border-t pt-6 mt-6">
                            <h2 className="text-lg font-semibold mb-4">Privacidad</h2>
                            <div className="flex items-center justify-between">
                                <div className="flex-1">
                                    <label htmlFor="showPersonalData" className="text-sm font-medium">
                                        Mostrar fecha de nacimiento y género en mi perfil público
                                    </label>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                        Cuando está activado, otros usuarios pueden ver tu edad y género. Los administradores siempre ven esta información.
                                    </p>
                                </div>
                                <Switch
                                    id="showPersonalData"
                                    checked={showPersonalData}
                                    onCheckedChange={setShowPersonalData}
                                    data-testid="privacy-switch"
                                />
                            </div>
                        </div>

                        {/* Interests */}
                        <div className="border-t pt-6 mt-6">
                            <h2 className="text-lg font-semibold mb-4">Intereses</h2>
                            <div className="space-y-2 max-h-64 overflow-y-auto">
                                {availableInterests.length === 0 ? (
                                    <p className="text-gray-500 text-sm">No hay intereses disponibles</p>
                                ) : (
                                    availableInterests.map((interest) => (
                                        <label
                                            key={interest.uri}
                                            className="flex items-center gap-2 cursor-pointer p-2 hover:bg-gray-50 dark:hover:bg-gray-800 rounded"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selectedInterests.includes(interest.uri!)}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setSelectedInterests([...selectedInterests, interest.uri!]);
                                                    } else {
                                                        setSelectedInterests(selectedInterests.filter(uri => uri !== interest.uri!));
                                                    }
                                                }}
                                                className="w-4 h-4"
                                                data-testid={`interest-checkbox-${interest.id}`}
                                            />
                                            <span className="text-sm">{interest.name}</span>
                                        </label>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Form Actions */}
                        <div className="flex gap-3 pt-4">
                            <Button
                                type="submit"
                                data-testid="submit-profile"
                                disabled={isSaving}
                            >
                                {isSaving ? 'Guardando...' : 'Guardar Cambios'}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setIsEditing(false);
                                    reset();
                                    setAgeError(null);
                                }}
                                disabled={isSaving}
                            >
                                Cancelar
                            </Button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}

function formatGender(gender: string): string {
    const genderMap: Record<string, string> = {
        'MALE': 'Hombre',
        'FEMALE': 'Mujer',
        'NON_BINARY': 'No binario',
        'UNDISCLOSED': 'Prefiero no decirlo',
    };
    return genderMap[gender] || gender;
}
