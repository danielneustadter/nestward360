import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthResponse, AuthTokens, UserPublic } from '@nestward360/shared';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { User } from '../entities';

const AVATAR_COLORS = ['#e5484d', '#f76b15', '#ffb224', '#46a758', '#0090ff', '#8e4ec6', '#e93d82'];
export const REFRESH_SECRET = () =>
  process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
  ) {}

  toPublic(u: User): UserPublic {
    return { id: u.id, email: u.email, name: u.name, avatarColor: u.avatarColor };
  }

  private async tokens(user: User): Promise<AuthTokens> {
    const payload = { sub: user.id, email: user.email };
    return {
      accessToken: await this.jwt.signAsync(payload),
      refreshToken: await this.jwt.signAsync(payload, {
        secret: REFRESH_SECRET(),
        expiresIn: '30d',
      }),
    };
  }

  async register(email: string, password: string, name: string): Promise<AuthResponse> {
    const normalized = email.trim().toLowerCase();
    if (await this.users.findOneBy({ email: normalized })) {
      throw new ConflictException('Email already registered');
    }
    const user = await this.users.save(
      this.users.create({
        email: normalized,
        passwordHash: await bcrypt.hash(password, 10),
        name: name.trim(),
        avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
      }),
    );
    return { user: this.toPublic(user), ...(await this.tokens(user)) };
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const user = await this.users.findOneBy({ email: email.trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return { user: this.toPublic(user), ...(await this.tokens(user)) };
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(refreshToken, {
        secret: REFRESH_SECRET(),
      });
      const user = await this.users.findOneByOrFail({ id: payload.sub });
      return this.tokens(user);
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }
}
